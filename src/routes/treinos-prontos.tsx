import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Clock, Dumbbell, Home, ImageIcon, Plus, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/treinos-prontos")({
  validateSearch: (s: Record<string, unknown>): { as?: string } => ({ as: typeof s.as === "string" ? s.as : undefined }),
  component: () => (
    <AuthGate>
      <AppShell>
        <TreinosProntosPage />
      </AppShell>
    </AuthGate>
  ),
});

type TreinoCat = {
  id: string;
  nome: string;
  grupo_foco: string;
  nivel: string;
  duracao_estimada_min: number | null;
  descricao: string | null;
  sequencia_ordem: number | null;
  programa: string | null;
  objetivo: string | null;
  local: string | null;
  duracao_minutos: number | null;
};

type TceRow = {
  id: number;
  treino_catalogo_id: string;
  exercicio_catalogo_id: string;
  ordem: number;
  series: string | null;
  reps: string | null;
  descanso: string | null;
  observacao: string | null;
};
type ExCatMini = {
  id: string;
  nome: string;
  imagem_url: string | null;
  variacoes: string | null;
  grupo_muscular: string;
};

const NIVEIS = ["Iniciante", "Intermediário", "Avançado"] as const;
const OBJETIVOS: { v: string; label: string }[] = [
  { v: "hipertrofia", label: "Hipertrofia" },
  { v: "emagrecimento", label: "Emagrecimento" },
  { v: "resistencia", label: "Resistência" },
  { v: "manutencao", label: "Manutenção" },
  { v: "mobilidade", label: "Mobilidade" },
];
const LOCAIS: { v: string; label: string }[] = [
  { v: "casa", label: "Casa" },
  { v: "academia", label: "Academia" },
  { v: "ambos", label: "Ambos" },
];
const DURACOES: { v: string; label: string }[] = [
  { v: "curto", label: "Até 20min" },
  { v: "medio", label: "20-40min" },
  { v: "longo", label: "40min+" },
];

const NIVEL_CLASS: Record<string, string> = {
  "Iniciante": "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  "Intermediário": "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  "Avançado": "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
};

function objetivoLabel(v: string | null) {
  return OBJETIVOS.find((o) => o.v === v)?.label ?? null;
}
function localLabel(v: string | null) {
  return LOCAIS.find((l) => l.v === v)?.label ?? null;
}
function duracaoDe(t: TreinoCat) {
  return t.duracao_minutos ?? t.duracao_estimada_min ?? null;
}
function faixaDuracao(min: number | null) {
  if (min === null) return null;
  if (min <= 20) return "curto";
  if (min <= 40) return "medio";
  return "longo";
}

/** Traduz siglas e termos técnicos do nome do treino em linguagem simples. */
const TERMOS: { re: RegExp; texto: string }[] = [
  { re: /\bhiit\b/i, texto: "tiros curtos e intensos com pausa pra recuperar" },
  { re: /\bpush\b/i, texto: "movimentos de empurrar: peito, ombro e tríceps" },
  { re: /\bpull\b/i, texto: "movimentos de puxar: costas e bíceps" },
  { re: /\bposterior\b/i, texto: "parte de trás das pernas e glúteo" },
  { re: /\bcardio\b|aer[oó]bic/i, texto: "parte final pra acelerar o coração e queimar calorias" },
  { re: /\bcore\b/i, texto: "abdômen e lombar, a região do meio do corpo" },
  { re: /\bmobilidade\b|alongament/i, texto: "soltar as articulações e alongar" },
  { re: /\bfull\s?body\b|corpo inteiro/i, texto: "corpo todo em um só treino" },
];
function explicacaoSimples(nome: string) {
  const partes = TERMOS.filter((t) => t.re.test(nome)).map((t) => t.texto);
  if (partes.length === 0) return null;
  return partes.join(" + ");
}

/** Copia um treino do catálogo para a conta do usuário (treino + exercícios). */
async function adicionarTreinoNaConta(userId: string, treino: TreinoCat) {
  const { data: maxT } = await supabase
    .from("treinos").select("posicao")
    .eq("user_id", userId)
    .order("posicao", { ascending: false }).limit(1).maybeSingle();
  const proxPos = ((maxT?.posicao as number | undefined) ?? 0) + 1;
  const { data: novo, error: tErr } = await supabase
    .from("treinos")
    .insert({ user_id: userId, posicao: proxPos, nome: treino.nome })
    .select("id").single();
  if (tErr || !novo) throw tErr ?? new Error("falha ao criar treino");

  const { data: tce, error: eErr } = await supabase
    .from("treinos_catalogo_exercicios")
    .select("*").eq("treino_catalogo_id", treino.id).order("ordem");
  if (eErr) throw eErr;
  const lista = (tce ?? []) as TceRow[];
  if (lista.length === 0) return;

  const ids = Array.from(new Set(lista.map((r) => r.exercicio_catalogo_id)));
  const { data: cat } = await supabase
    .from("exercicios_catalogo")
    .select("id, nome, variacoes")
    .in("id", ids);
  const map = new Map<string, { nome: string; variacoes: string | null }>();
  (cat ?? []).forEach((c) => map.set(c.id as string, { nome: c.nome as string, variacoes: (c.variacoes as string | null) ?? null }));

  const rows = lista.map((e, i) => ({
    user_id: userId,
    treino_id: novo.id as string,
    ordem: i + 1,
    nome: map.get(e.exercicio_catalogo_id)?.nome ?? "Exercício",
    series: e.series ? parseInt(String(e.series), 10) || 3 : 3,
    reps: e.reps ?? "8-10",
    variacoes: map.get(e.exercicio_catalogo_id)?.variacoes ?? "",
    catalogo_id: e.exercicio_catalogo_id,
  }));
  const { error: iErr } = await supabase.from("exercicios").insert(rows);
  if (iErr) throw iErr;
}

function AdicionarPrograma({ lista }: { lista: TreinoCat[] }) {
  const { effectiveUserId } = useEffectiveUserId();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const run = async () => {
    if (!effectiveUserId) return;
    setBusy(true);
    try {
      const ordenados = [...lista];
      for (const t of ordenados) {
        await adicionarTreinoNaConta(effectiveUserId, t);
      }
      toast.success(`${ordenados.length} treinos adicionados à sua conta`);
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar programa");
    } finally {
      setBusy(false);
    }
  };

  if (lista.length < 2) return null;

  return (
    <>
      <Button variant="outline" size="sm" className="h-7 text-xs shrink-0" onClick={() => setOpen(true)}>
        <Plus className="h-3 w-3 mr-1" /> Adicionar programa
      </Button>
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Adicionar os {lista.length} treinos?</DialogTitle>
            <DialogDescription>
              Todos os treinos deste programa vão para a sua lista de Meu Treino, na ordem certa.
              Seus treinos atuais continuam lá.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={run} disabled={busy} className="w-full font-semibold" size="lg">
              {busy ? "Adicionando…" : `Adicionar ${lista.length} treinos`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Chips({
  value, onChange, options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { v: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {[{ v: "todos", label: "Todos" }, ...options].map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
            value === o.v
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card border-border text-muted-foreground hover:border-primary/50"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function TreinosProntosPage() {
  const { data: treinos = [], isLoading } = useQuery({
    queryKey: ["treinos_catalogo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos_catalogo").select("*").eq("ativo", true).order("nome");
      if (error) throw error;
      return (data ?? []) as TreinoCat[];
    },
    staleTime: 10 * 60_000,
  });
  const { data: counts = {} } = useQuery({
    queryKey: ["treinos_catalogo_counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos_catalogo_exercicios").select("treino_catalogo_id");
      if (error) throw error;
      const map: Record<string, number> = {};
      (data ?? []).forEach((r) => {
        const k = r.treino_catalogo_id as string;
        map[k] = (map[k] ?? 0) + 1;
      });
      return map;
    },
    staleTime: 10 * 60_000,
  });

  const [selected, setSelected] = useState<TreinoCat | null>(null);
  const [programa, setPrograma] = useState("todos");
  const [nivel, setNivel] = useState("todos");
  const [objetivo, setObjetivo] = useState("todos");
  const [local, setLocal] = useState("todos");
  const [duracao, setDuracao] = useState("todos");

  const programas = useMemo(() => {
    const s = new Set<string>();
    treinos.forEach((t) => t.programa && s.add(t.programa));
    return Array.from(s).sort();
  }, [treinos]);

  const filtrados = useMemo(() => treinos.filter((t) => {
    if (programa !== "todos" && (t.programa ?? "") !== programa) return false;
    if (nivel !== "todos" && t.nivel !== nivel) return false;
    if (objetivo !== "todos" && t.objetivo !== objetivo) return false;
    if (local !== "todos" && t.local !== local && t.local !== "ambos") return false;
    if (duracao !== "todos" && faixaDuracao(duracaoDe(t)) !== duracao) return false;
    return true;
  }), [treinos, programa, nivel, objetivo, local, duracao]);

  const grupos = useMemo(() => {
    const map: Record<string, TreinoCat[]> = {};
    filtrados.forEach((t) => {
      (map[t.programa ?? t.grupo_foco] ||= []).push(t);
    });
    Object.values(map).forEach((lista) =>
      lista.sort((a, b) => {
        const sa = a.sequencia_ordem ?? 9999;
        const sb = b.sequencia_ordem ?? 9999;
        if (sa !== sb) return sa - sb;
        return a.nome.localeCompare(b.nome);
      })
    );
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtrados]);

  const temFiltro = programa !== "todos" || nivel !== "todos" || objetivo !== "todos"
    || local !== "todos" || duracao !== "todos";
  const limpar = () => {
    setPrograma("todos"); setNivel("todos"); setObjetivo("todos");
    setLocal("todos"); setDuracao("todos");
  };

  return (
    <div className="space-y-4">
      <ViewingAsBanner />
      <header>
        <h1 className="text-3xl font-display font-bold">Treinos prontos</h1>
        <p className="text-sm text-muted-foreground">
          {filtrados.length} de {treinos.length} modelos
        </p>
      </header>

      <div className="space-y-3 rounded-2xl border border-border bg-card p-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Programa</p>
          <Select value={programa} onValueChange={setPrograma}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os programas</SelectItem>
              {programas.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Nível</p>
          <Chips value={nivel} onChange={setNivel} options={NIVEIS.map((n) => ({ v: n, label: n }))} />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Objetivo</p>
          <Chips value={objetivo} onChange={setObjetivo} options={OBJETIVOS} />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Local</p>
          <Chips value={local} onChange={setLocal} options={LOCAIS} />
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Duração</p>
          <Chips value={duracao} onChange={setDuracao} options={DURACOES} />
        </div>
        {temFiltro && (
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={limpar}>
            <X className="h-3 w-3 mr-1" /> Limpar filtros
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : filtrados.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          Nenhum treino com esses filtros.
        </p>
      ) : (
        <div className="space-y-5">
          {grupos.map(([grupo, lista]) => (
            <section key={grupo} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  {grupo}
                  <span className="text-xs font-normal text-muted-foreground">({lista.length})</span>
                </h2>
                <AdicionarPrograma lista={lista} />
              </div>
              <ul className="space-y-2">
                {lista.map((t) => {
                  const min = duracaoDe(t);
                  const explica = explicacaoSimples(t.nome);
                  return (
                    <li key={t.id}>
                      <button
                        onClick={() => setSelected(t)}
                        className="w-full text-left rounded-2xl border border-border bg-card p-3 hover:border-primary/50 transition-colors"
                      >
                        <div className="font-semibold leading-tight">{t.nome}</div>
                        {explica && (
                          <div className="text-xs text-muted-foreground mt-0.5">{explica}</div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <Badge variant="outline" className={NIVEL_CLASS[t.nivel] ?? ""}>{t.nivel}</Badge>
                          {min && (
                            <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />{min}min</Badge>
                          )}
                          {localLabel(t.local) && (
                            <Badge variant="outline">
                              {t.local === "casa"
                                ? <Home className="h-3 w-3 mr-1" />
                                : <Dumbbell className="h-3 w-3 mr-1" />}
                              {localLabel(t.local)}
                            </Badge>
                          )}
                          {objetivoLabel(t.objetivo) && (
                            <Badge variant="secondary">{objetivoLabel(t.objetivo)}</Badge>
                          )}
                          <Badge variant="outline">
                            <Dumbbell className="h-3 w-3 mr-1" />{counts[t.id] ?? 0} ex.
                          </Badge>
                        </div>
                        {t.descricao && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{t.descricao}</p>
                        )}
                        <span className="mt-2 inline-block text-xs font-semibold text-primary">Ver treino →</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <TreinoModal item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function TreinoModal({ item, onClose }: { item: TreinoCat | null; onClose: () => void }) {
  const { effectiveUserId } = useEffectiveUserId();
  const [adding, setAdding] = useState(false);

  const { data: exercicios = [], isLoading } = useQuery({
    queryKey: ["treino-catalogo-ex", item?.id],
    enabled: !!item,
    queryFn: async () => {
      const { data: tce, error } = await supabase
        .from("treinos_catalogo_exercicios")
        .select("*").eq("treino_catalogo_id", item!.id).order("ordem");
      if (error) throw error;
      const ids = Array.from(new Set((tce ?? []).map((r) => r.exercicio_catalogo_id as string)));
      const { data: cat } = await supabase
        .from("exercicios_catalogo")
        .select("id, nome, imagem_url, variacoes, grupo_muscular")
        .in("id", ids);
      const map = new Map<string, ExCatMini>();
      (cat ?? []).forEach((c) => map.set(c.id as string, c as ExCatMini));
      return ((tce ?? []) as TceRow[]).map((r) => ({ ...r, cat: map.get(r.exercicio_catalogo_id) ?? null }));
    },
  });

  if (!item) return null;

  const addToMyAccount = async () => {
    if (!effectiveUserId) return;
    setAdding(true);
    try {
      await adicionarTreinoNaConta(effectiveUserId, item);
      toast.success(`"${item.nome}" adicionado à sua conta`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar");
    } finally {
      setAdding(false);
    }
  };

  const min = duracaoDe(item);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item.nome}</DialogTitle>
          <DialogDescription className="sr-only">Detalhes do treino pronto</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{item.programa ?? item.grupo_foco}</Badge>
            <Badge variant="outline" className={NIVEL_CLASS[item.nivel] ?? ""}>{item.nivel}</Badge>
            {min && (
              <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />{min}min</Badge>
            )}
            {localLabel(item.local) && <Badge variant="outline">{localLabel(item.local)}</Badge>}
            {objetivoLabel(item.objetivo) && <Badge variant="secondary">{objetivoLabel(item.objetivo)}</Badge>}
          </div>
          {explicacaoSimples(item.nome) && (
            <p className="text-sm text-muted-foreground">{explicacaoSimples(item.nome)}</p>
          )}
          {item.descricao && <p className="text-sm text-muted-foreground whitespace-pre-line">{item.descricao}</p>}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Exercícios ({exercicios.length})
            </h3>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : (
              <ol className="space-y-2">
                {exercicios.map((e, i) => (
                  <li key={e.id} className="flex gap-3 items-start rounded-xl border border-border bg-background p-3">
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-muted overflow-hidden flex items-center justify-center">
                      {e.cat?.imagem_url ? (
                        <img src={e.cat.imagem_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <ImageIcon className="h-5 w-5 text-muted-foreground/40" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold leading-tight">
                        {i + 1}. {e.cat?.nome ?? "—"}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {e.series ?? "?"} × {e.reps ?? "?"}
                        {e.descanso && <> · {e.descanso}</>}
                      </div>
                      {e.observacao && <div className="text-xs text-muted-foreground italic mt-0.5">{e.observacao}</div>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={addToMyAccount} disabled={adding || isLoading} className="w-full font-semibold" size="lg">
            <Plus className="h-4 w-4 mr-1.5" />
            {adding ? "Adicionando…" : "Adicionar à minha conta"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
