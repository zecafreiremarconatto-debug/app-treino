import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Check, ChevronLeft, Play, Plus, Save, Trash2, Sparkles, Loader2, Dumbbell, X, Search, Timer, Activity, Pencil } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { gerarPreviaTreino, salvarTreinoIA, type TreinoIA } from "@/lib/treino-ia";
import { calcularMetricas, formatarDuracao, type SerieFinalizada, type TipoEsforco } from "@/lib/treino-metrics";
import { RelatorioSessao } from "@/components/RelatorioSessao";
import { RelatorioDia } from "@/components/RelatorioDia";
import { ImagemExercicio } from "@/components/ImagemExercicio";
import { HistoricoTreinos } from "@/components/HistoricoTreinos";
import { parseVariacoes, unidadeCarga, cargaTotal, rotuloCarga } from "@/lib/variacoes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/treino")({
  validateSearch: (s: Record<string, unknown>): { as?: string; sessao?: string; dia?: string; retomar?: number } => ({
    as: typeof s.as === "string" ? s.as : undefined,
    sessao: typeof s.sessao === "string" ? s.sessao : undefined,
    dia: typeof s.dia === "string" ? s.dia : undefined,
    retomar: typeof s.retomar === "number"
      ? s.retomar
      : typeof s.retomar === "string" && s.retomar !== "" && !Number.isNaN(Number(s.retomar))
        ? Number(s.retomar)
        : undefined,
  }),
  component: () => (
    <AuthGate>
      <AppShell>
        <TreinoPage />
      </AppShell>
    </AuthGate>
  ),
});


type Treino = { id: string; posicao: number; nome: string };
type TipoExecucao = "carga_reps" | "tempo" | "cardio";
type Exercicio = {
  id: string; ordem: number; nome: string;
  series: number; reps: string; variacoes: string;
  catalogo_id: string | null;
  tipo_execucao?: TipoExecucao;
  imagem_url?: string | null;
  tipo_esforco?: TipoEsforco;
  execucao?: string | null;
  dicas?: string | null;
  variacoes_catalogo?: string | null;
  termos_youtube?: string | null;
};
type SerieState = {
  carga: string; reps: string; feito: boolean;
  variacao: string; notas: string;
  feito_em: string | null;
};
type ExSession = { ex: Exercicio; series: SerieState[]; obs: string };

function TreinoPage() {
  const { effectiveUserId } = useEffectiveUserId();
  const userId = effectiveUserId;
  const search = Route.useSearch();

  // Despacha antes de qualquer outro hook — evita "rendered fewer hooks"
  // ao navegar entre lista, execução e relatórios.
  if (search.sessao) {
    return <RelatorioSessao sessaoId={search.sessao} userId={userId} />;
  }
  if (search.dia) {
    return <RelatorioDia dia={search.dia} userId={userId} />;
  }
  return <TreinoLista userId={userId} retomarPos={search.retomar} />;
}

function TreinoLista({ userId, retomarPos }: { userId: string; retomarPos?: number }) {
  const { profile } = useAuth();
  const { isViewingAs } = useEffectiveUserId();
  const navigate = useNavigate();
  const [selecionado, setSelecionado] = useState<Treino | null>(null);
  const qc = useQueryClient();


  const { data: treinos = [], isLoading } = useQuery({
    queryKey: ["treinos", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos").select("*").eq("user_id", userId).order("posicao");
      if (error) throw error;
      return data as Treino[];
    },
  });

  const { data: ultimaSessao } = useQuery({
    queryKey: ["ultima-sessao", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("sessoes")
        .select("treino_posicao, data")
        .eq("user_id", userId)
        .order("data", { ascending: false })
        .order("criado_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data as { treino_posicao: number | null; data: string } | null;
    },
  });

  const hojeISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const { data: sessoesHoje = 0 } = useQuery({
    queryKey: ["sessoes-hoje", userId, hojeISO],
    queryFn: async () => {
      const { count } = await supabase
        .from("sessoes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("data", hojeISO);
      return count ?? 0;
    },
  });

  const sugeridoPos = useMemo(() => {
    if (treinos.length === 0) return null;
    if (!ultimaSessao?.treino_posicao) return treinos[0].posicao;
    const idx = treinos.findIndex((t) => t.posicao === ultimaSessao.treino_posicao);
    if (idx === -1) return treinos[0].posicao;
    return treinos[(idx + 1) % treinos.length].posicao;
  }, [treinos, ultimaSessao]);

  const hojeStr = useMemo(() => {
    const d = new Date();
    return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  }, []);

  // Retomar treino em andamento (vindo do banner global)
  useEffect(() => {
    if (retomarPos == null || selecionado) return;
    const alvo = treinos.find((t) => t.posicao === retomarPos);
    if (alvo) setSelecionado(alvo);
  }, [retomarPos, treinos, selecionado]);

  if (selecionado) {
    return <TreinoExecucao treino={selecionado} onVoltar={() => {
      setSelecionado(null);
      if (retomarPos != null) {
        navigate({ to: "/treino", search: {}, replace: true });
      }
    }} userId={userId} />;
  }


  // IA pode ser usada: pelo dono com feature ativa + plano ativo, ou por admin/personal vinculado
  const podeUsarIA = isViewingAs
    ? (profile?.isAdmin || profile?.role === "personal")
    : !!(profile?.treinador_virtual_ativo && profile?.plano.ativo);

  return (
    <div className="space-y-6 pb-2">
      <ViewingAsBanner />
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display font-bold">Meu Treino</h1>
          <p className="text-sm text-muted-foreground capitalize">{hojeStr}</p>
        </div>
        {podeUsarIA && (
          <GerarIADialog
            alunoId={isViewingAs ? userId : undefined}
            onCreated={() => qc.invalidateQueries({ queryKey: ["treinos", userId] })}
          />
        )}
      </header>

      {profile && !isViewingAs && profile.quer_treinador_virtual && !profile.treinador_virtual_ativo && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/5 px-3 py-2 text-xs text-amber-300">
          <Sparkles className="inline h-3 w-3 mr-1" />
          Aguardando o admin liberar o treinador virtual na sua conta.
        </div>
      )}

      {sessoesHoje > 0 && (
        <button
          onClick={() => navigate({ to: "/treino", search: { dia: hojeISO } })}
          className="w-full rounded-xl border border-primary/40 bg-primary/5 px-4 py-2 text-left flex items-center gap-2 hover:border-primary transition-colors"
        >
          <Activity className="h-4 w-4 text-primary" />
          <div className="flex-1 text-sm">
            <span className="font-semibold text-foreground">Resumo de hoje</span>
            <span className="text-muted-foreground"> · {sessoesHoje} {sessoesHoje === 1 ? "sessão" : "sessões"}</span>
          </div>
        </button>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : treinos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-5 space-y-4">
          <div className="text-center">
            <p className="font-display text-lg font-semibold">Vamos começar</p>
            <p className="text-sm text-muted-foreground">Três passos pro seu primeiro treino:</p>
          </div>
          <ol className="space-y-3">
            {[
              {
                t: "Escolha um treino",
                d: podeUsarIA
                  ? "Gere um treino com a inteligência artificial no botão acima, ou pegue um modelo pronto."
                  : "Pegue um modelo pronto ou monte o seu em Ajustes.",
              },
              { t: "Toque em Iniciar treino", d: "O cronômetro começa e você pode registrar cada série." },
              { t: "Marque as séries feitas", d: "Anote peso e repetições e finalize pra ver seu relatório." },
            ].map((p, i) => (
              <li key={p.t} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                  {i + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold leading-tight">{p.t}</p>
                  <p className="text-xs text-muted-foreground">{p.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1 font-semibold" onClick={() => navigate({ to: "/treinos-prontos" })}>
              Ver treinos prontos
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => navigate({ to: "/ajustes" })}>
              Montar meu treino
            </Button>
          </div>
        </div>
      ) : (
        <>
          {sugeridoPos != null && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ultimaSessao?.treino_posicao
                ? `Último treino registrado: Treino ${ultimaSessao.treino_posicao}. Sugerido a seguir:`
                : "Comece pelo primeiro treino da sequência:"}
            </p>
          )}
          <ul className="grid gap-3 pt-1">
            {treinos.map((t) => {
              const sugerido = t.posicao === sugeridoPos;
              return (
                <li key={t.id} className="relative">
                  <button
                    onClick={() => setSelecionado(t)}
                    className={`w-full min-h-28 text-left rounded-2xl p-4 pr-24 border transition ${
                      sugerido
                        ? "bg-primary/10 border-primary hover:border-primary"
                        : "bg-card border-border hover:border-primary/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                      <div className="text-xs uppercase tracking-wider text-muted-foreground">Treino {t.posicao}</div>
                      {sugerido && (
                        <span className="shrink-0 text-[10px] uppercase tracking-wider font-semibold text-primary">
                          Sugerido hoje
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-lg leading-tight font-display font-semibold text-foreground sm:text-xl">{t.nome}</div>
                  </button>
                  <TreinoAcoes
                    treino={t}
                    userId={userId}
                    onChanged={() => qc.invalidateQueries({ queryKey: ["treinos", userId] })}
                  />
                </li>
              );
            })}
          </ul>

        </>
      )}

      <HistoricoTreinos userId={userId} />
    </div>
  );
}

function TreinoAcoes({ treino, userId, onChanged }: { treino: Treino; userId: string; onChanged: () => void }) {
  const [editOpen, setEditOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [nome, setNome] = useState(treino.nome);
  const [salvando, setSalvando] = useState(false);

  const renomear = async () => {
    const novo = nome.trim();
    if (!novo) { toast.error("Dê um nome ao treino"); return; }
    setSalvando(true);
    const { error } = await supabase.from("treinos").update({ nome: novo }).eq("id", treino.id).eq("user_id", userId);
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Treino renomeado");
    onChanged();
    setEditOpen(false);
  };

  const excluir = async () => {
    const { error } = await supabase.from("treinos").delete().eq("id", treino.id).eq("user_id", userId);
    if (error) { toast.error(error.message); return; }
    toast.success("Treino excluído da sua lista");
    onChanged();
  };

  return (
    <>
      <div className="absolute top-3 right-3 flex items-center gap-1">
        <Button
          size="icon" variant="ghost" aria-label={`Renomear ${treino.nome}`}
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          onClick={() => { setNome(treino.nome); setEditOpen(true); }}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          size="icon" variant="ghost" aria-label={`Excluir ${treino.nome}`}
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
          onClick={() => setDelOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Renomear treino</DialogTitle></DialogHeader>
          <div className="space-y-1.5">
            <Label>Nome do treino</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Peito + Tríceps + Core" />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancelar</Button>
            <Button onClick={renomear} disabled={salvando} className="font-semibold">
              {salvando ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={delOpen} onOpenChange={setDelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{treino.nome}" da sua lista?</AlertDialogTitle>
            <AlertDialogDescription>
              O treino sai dos seus treinos, mas os treinos que você já realizou continuam no histórico
              e nos relatórios. Os modelos prontos e a biblioteca não são afetados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={excluir} className="bg-destructive text-destructive-foreground">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}


function GerarIADialog({ alunoId, onCreated }: { alunoId?: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [foco, setFoco] = useState("");
  const [duracao, setDuracao] = useState("45");
  const [equip, setEquip] = useState("");
  const [ajuste, setAjuste] = useState("");
  const [previa, setPrevia] = useState<TreinoIA | null>(null);
  const [loading, setLoading] = useState(false);

  const gerar = async (comAjuste?: string) => {
    if (!foco.trim()) { toast.error("Diga o foco do treino"); return; }
    setLoading(true);
    try {
      const t = await gerarPreviaTreino({
        foco: foco.trim(),
        duracao_min: duracao ? +duracao : undefined,
        equipamentos: equip.trim() || undefined,
        aluno_id: alunoId,
        ajuste: comAjuste?.trim() || undefined,
      });
      setPrevia(t); setAjuste("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao gerar");
    } finally { setLoading(false); }
  };

  const salvar = async () => {
    if (!previa) return;
    setLoading(true);
    try {
      const res = await salvarTreinoIA(previa, alunoId);
      toast.success(`Treino salvo: ${res.totalExercicios} exercícios`);
      setOpen(false); setPrevia(null); setFoco(""); setEquip("");
      onCreated();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally { setLoading(false); }
  };

  const removerEx = (i: number) =>
    setPrevia((p) => p && { ...p, exercicios: p.exercicios.filter((_, k) => k !== i) });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setPrevia(null); }}>
      <DialogTrigger asChild>
        <Button size="sm" className="font-semibold shrink-0">
          <Sparkles className="h-4 w-4 mr-1" /> Gerar com IA
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Treinador Virtual</DialogTitle>
        </DialogHeader>
        {!previa ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Foco do treino</Label>
              <Textarea placeholder="Ex: pernas e glúteo, força máxima, sem corrida"
                value={foco} onChange={(e) => setFoco(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Duração (min)</Label>
                <Input type="number" inputMode="numeric" value={duracao} onChange={(e) => setDuracao(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Equipamentos</Label>
                <Input placeholder="academia / casa / halteres" value={equip} onChange={(e) => setEquip(e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Ele usa seu perfil, suas cargas recentes, seus treinos atuais e o que ele já sabe de você (lesões, preferências). Você vê uma prévia antes de salvar.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="font-semibold">{previa.nome}</p>
              {previa.observacao && <p className="text-xs text-muted-foreground mt-1">{previa.observacao}</p>}
            </div>
            <ul className="space-y-1.5">
              {previa.exercicios.map((e, i) => (
                <li key={i} className="flex items-start justify-between gap-2 rounded-md border p-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{e.nome}</p>
                    <p className="text-xs text-muted-foreground">{e.series} × {e.reps}{e.variacoes ? ` · ${e.variacoes}` : ""}</p>
                    {!e.no_catalogo && <p className="text-xs text-amber-500">Fora da biblioteca (sem vídeo/imagem)</p>}
                  </div>
                  <button type="button" onClick={() => removerEx(i)} className="text-xs text-muted-foreground hover:text-destructive shrink-0">Remover</button>
                </li>
              ))}
            </ul>
            <div className="space-y-1.5">
              <Label>Quer ajustar?</Label>
              <div className="flex gap-2">
                <Input placeholder="Ex: menos ombro, mais glúteo" value={ajuste} onChange={(e) => setAjuste(e.target.value)} />
                <Button variant="secondary" disabled={loading || !ajuste.trim()} onClick={() => gerar(ajuste)}>Refazer</Button>
              </div>
            </div>
          </div>
        )}
        <DialogFooter>
          {!previa ? (
            <>
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={loading}>Cancelar</Button>
              <Button onClick={() => gerar()} disabled={loading} className="font-semibold">
                {loading ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Montando…</> : "Ver prévia"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => gerar()} disabled={loading}>Gerar outro</Button>
              <Button onClick={salvar} disabled={loading || !previa.exercicios.length} className="font-semibold">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar treino"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


function abrirVideo(nomeExercicio: string, sexoUsuario: string | null | undefined) {
  const genero = sexoUsuario === "masculino" ? "masculino" : "feminino";
  const termoBusca = `${nomeExercicio} forma correta ${genero} academia`;
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(termoBusca)}`;
  window.open(url, "_blank");
}

function TreinoExecucao({ treino, onVoltar, userId }: { treino: Treino; onVoltar: () => void; userId: string }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<ExSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [draftSaved, setDraftSaved] = useState<Date | null>(null);
  const [lightbox, setLightbox] = useState<Exercicio | null>(null);
  const [inicio, setInicio] = useState<Date | null>(null);
  const [now, setNow] = useState<Date>(new Date());
  const [ultimosValores, setUltimosValores] = useState<Map<string, { carga: string | null; reps: string | null }>>(new Map());
  const inicializou = useRef(false);

  // Busca últimos valores de carga/reps por (exercício, variação, série) nas
  // últimas sessões deste treino. A chave inclui a variação porque halteres e
  // máquina têm cargas completamente diferentes.
  useEffect(() => {
    if (items.length === 0) return;
    let cancelado = false;
    (async () => {
      const { data: sessoesRec } = await supabase
        .from("sessoes")
        .select("id")
        .eq("user_id", userId)
        .eq("treino_posicao", treino.posicao)
        .order("data", { ascending: false })
        .order("criado_em", { ascending: false })
        .limit(6);
      const ids = (sessoesRec ?? []).map((s) => s.id as number);
      if (ids.length === 0 || cancelado) return;
      const nomes = Array.from(new Set(items.map((it) => it.ex.nome)));
      const { data: series } = await supabase
        .from("sessao_series")
        .select("sessao_id, exercicio_nome, serie_num, carga, reps, variacao")
        .in("sessao_id", ids)
        .in("exercicio_nome", nomes);
      if (cancelado) return;
      // ids já vem da mais recente para a mais antiga
      const prioridade = new Map(ids.map((id, i) => [id, i]));
      const map = new Map<string, { carga: string | null; reps: string | null; prio: number }>();
      (series ?? []).forEach((s) => {
        const nome = s.exercicio_nome as string;
        const num = s.serie_num as number;
        const varia = ((s.variacao as string | null) ?? "").trim();
        const prio = prioridade.get(s.sessao_id as number) ?? 99;
        const valor = {
          carga: s.carga != null ? String(s.carga) : null,
          reps: s.reps != null ? String(s.reps) : null,
          prio,
        };
        for (const key of [`${nome}|${varia}|${num}`, `${nome}|${varia}|*`, `${nome}||${num}`]) {
          const atual = map.get(key);
          if (!atual || prio < atual.prio) map.set(key, valor);
        }
      });
      const final = new Map<string, { carga: string | null; reps: string | null }>();
      map.forEach((v, k) => final.set(k, { carga: v.carga, reps: v.reps }));
      setUltimosValores(final);
    })();
    return () => { cancelado = true; };
  }, [items.length, userId, treino.posicao]);

  // Cronômetro tick
  useEffect(() => {
    if (!inicio) return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [inicio]);

  const elapsedSeg = inicio ? Math.max(0, Math.floor((now.getTime() - inicio.getTime()) / 1000)) : 0;

  // Load exercises + draft
  useEffect(() => {
    (async () => {
      setLoading(true);
      const [{ data: exsData }, { data: rascData }] = await Promise.all([
        supabase.from("exercicios").select("*").eq("treino_id", treino.id).order("ordem"),
        supabase.from("rascunhos").select("conteudo, updated_at").eq("user_id", userId).eq("treino_posicao", treino.posicao).maybeSingle(),
      ]);
      const exs = (exsData as Exercicio[]) ?? [];
      const rascRaw = rascData?.conteudo as { items?: ExSession[]; inicio_iso?: string } | undefined;
      // Rascunho só vale para um treino em andamento de hoje. Rascunhos antigos
      // (dias anteriores ou nunca iniciados) são descartados para os campos
      // voltarem vazios, com apenas a "sombra" de sugestão.
      const hoje = new Date().toISOString().slice(0, 10);
      const rascDia = (rascData?.updated_at as string | undefined)?.slice(0, 10);
      const rascValido = !!rascRaw?.inicio_iso
        && (rascRaw.inicio_iso as string).slice(0, 10) === hoje
        && (!rascDia || rascDia === hoje);
      const rasc = rascValido ? rascRaw : undefined;
      if (rascData && !rascValido) {
        await supabase.from("rascunhos").delete().eq("user_id", userId).eq("treino_posicao", treino.posicao);
      }


      // Batch fetch from catalogo: imagem_url + tipo_esforco
      const catIds = Array.from(new Set(exs.map((e) => e.catalogo_id).filter((x): x is string => !!x)));
      const nomesSemCat = Array.from(
        new Set(exs.filter((e) => !e.catalogo_id).map((e) => e.nome.trim()).filter(Boolean)),
      );
      type Meta = { imagem_url: string | null; tipo_esforco: TipoEsforco; tipo_execucao: TipoExecucao; execucao: string | null; dicas: string | null; variacoes_cat: string | null; termos_youtube: string | null };
      const metaById = new Map<string, Meta>();
      const metaByNome = new Map<string, Meta>();
      const toMeta = (c: Record<string, unknown>): Meta => ({
        imagem_url: (c.imagem_url as string | null) ?? null,
        tipo_esforco: ((c.tipo_esforco as string) === "aerobico" ? "aerobico" : "anaerobico") as TipoEsforco,
        tipo_execucao: (((c.tipo_execucao as string) === "tempo" || (c.tipo_execucao as string) === "cardio")
          ? (c.tipo_execucao as TipoExecucao) : "carga_reps"),
        execucao: (c.execucao as string | null) ?? null,
        dicas: (c.dicas as string | null) ?? null,
        variacoes_cat: (c.variacoes as string | null) ?? null,
        termos_youtube: (c.termos_youtube as string | null) ?? null,
      });
      if (catIds.length > 0) {
        const { data: catData } = await supabase
          .from("exercicios_catalogo")
          .select("id,imagem_url,tipo_esforco,tipo_execucao,execucao,dicas,variacoes,termos_youtube")
          .in("id", catIds);
        (catData ?? []).forEach((c) => metaById.set(c.id as string, toMeta(c as Record<string, unknown>)));
      }
      if (nomesSemCat.length > 0) {
        const { data: catByName } = await supabase
          .from("exercicios_catalogo")
          .select("nome,imagem_url,tipo_esforco,tipo_execucao,execucao,dicas,variacoes,termos_youtube")
          .in("nome", nomesSemCat);
        (catByName ?? []).forEach((c) =>
          metaByNome.set((c.nome as string).trim().toLowerCase(), toMeta(c as Record<string, unknown>)),
        );
      }

      const next: ExSession[] = exs.map((ex) => {
        const meta = ex.catalogo_id
          ? metaById.get(ex.catalogo_id)
          : metaByNome.get(ex.nome.trim().toLowerCase());
        const tipoExecRow = (ex as unknown as { tipo_execucao?: string }).tipo_execucao;
        const tipoExec: TipoExecucao = (tipoExecRow === "tempo" || tipoExecRow === "cardio")
          ? (tipoExecRow as TipoExecucao)
          : (meta?.tipo_execucao ?? "carga_reps");
        const exComMeta: Exercicio = {
          ...ex,
          imagem_url: meta?.imagem_url ?? null,
          tipo_esforco: meta?.tipo_esforco ?? "anaerobico",
          tipo_execucao: tipoExec,
          execucao: meta?.execucao ?? null,
          dicas: meta?.dicas ?? null,
          variacoes_catalogo: meta?.variacoes_cat ?? null,
          termos_youtube: meta?.termos_youtube ?? null,
        };
        const fromDraft = rasc?.items?.find((i) => i.ex.id === ex.id);
        if (fromDraft) {
          const series = fromDraft.series.map((s) => ({ ...s, feito_em: s.feito_em ?? null }));
          return { ex: exComMeta, series, obs: fromDraft.obs ?? "" };
        }
        return {
          ex: exComMeta,
          series: Array.from({ length: ex.series }, () => ({
            carga: "", reps: "", feito: false, variacao: "", notas: "", feito_em: null,
          })),
          obs: "",
        };
      });
      setItems(next);
      if (rasc?.inicio_iso) {
        setInicio(new Date(rasc.inicio_iso));
      }
      setLoading(false);
      inicializou.current = true;
    })();
  }, [treino.id, treino.posicao, userId]);

  // Autosave draft (debounced) — inclui inicio_iso para sobreviver a refresh
  useEffect(() => {
    if (!inicializou.current) return;
    const t = setTimeout(async () => {
      const { error } = await supabase.from("rascunhos").upsert({
        user_id: userId, treino_posicao: treino.posicao,
        conteudo: { items, treino_id: treino.id, inicio_iso: inicio?.toISOString() ?? null },
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,treino_posicao" });
      if (!error) setDraftSaved(new Date());
    }, 800);
    return () => clearTimeout(t);
  }, [items, userId, treino.posicao, treino.id, inicio]);

  const updateSerie = (exId: string, idx: number, patch: Partial<SerieState>) =>
    setItems((arr) => arr.map((it) => it.ex.id !== exId ? it : {
      ...it, series: it.series.map((s, i) => {
        if (i !== idx) return s;
        const next = { ...s, ...patch };
        // Se o usuário alternou "feito", grava/limpa timestamp automaticamente
        if (patch.feito !== undefined && patch.feito !== s.feito) {
          next.feito_em = patch.feito ? new Date().toISOString() : null;
        }
        return next;
      }),
    }));

  const addSerie = (exId: string) =>
    setItems((arr) => arr.map((it) => it.ex.id !== exId ? it : {
      ...it, series: [...it.series, { carga: "", reps: "", feito: false, variacao: "", notas: "", feito_em: null }],
    }));

  const removeSerie = (exId: string, idx: number) =>
    setItems((arr) => arr.map((it) => it.ex.id !== exId ? it : {
      ...it, series: it.series.filter((_, i) => i !== idx),
    }));

  const updateObs = (exId: string, obs: string) =>
    setItems((arr) => arr.map((it) => it.ex.id !== exId ? it : { ...it, obs }));

  // Variações disponíveis: do catálogo + as cadastradas no exercício do usuário
  const variacoesDisponiveis = (ex: Exercicio): string[] => {
    const lista = [...parseVariacoes(ex.variacoes_catalogo), ...parseVariacoes(ex.variacoes)];
    return lista.filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);
  };

  // Trocar a variação limpa carga/reps daquela série: a sugestão passa a ser a
  // da nova variação (halteres ≠ máquina).
  const setVariacao = (exId: string, idx: number, variacao: string) =>
    setItems((arr) => arr.map((it) => it.ex.id !== exId ? it : {
      ...it,
      series: it.series.map((s, i) => i !== idx ? s : { ...s, variacao, carga: "", reps: "" }),
    }));

  const removeExercicio = async (exId: string) => {
    const { error } = await supabase.from("exercicios").delete().eq("id", exId);
    if (error) { toast.error(error.message); return; }
    setItems((arr) => arr.filter((it) => it.ex.id !== exId));
    toast.success("Exercício removido");
  };

  const addExercicioFromCatalogo = async (cat: { id: string; nome: string; imagem_url: string | null; tipo_esforco?: TipoEsforco; tipo_execucao?: TipoExecucao }) => {
    const maxOrdem = items.reduce((m, it) => Math.max(m, it.ex.ordem), 0);
    const tipoExec: TipoExecucao = cat.tipo_execucao ?? "carga_reps";
    const repsDefault = tipoExec === "tempo" ? "30" : tipoExec === "cardio" ? "20" : "8-10";
    const { data, error } = await supabase.from("exercicios").insert({
      treino_id: treino.id,
      user_id: userId,
      catalogo_id: cat.id,
      nome: cat.nome,
      ordem: maxOrdem + 1,
      series: tipoExec === "cardio" ? 1 : 3,
      reps: repsDefault,
      variacoes: "",
      tipo_execucao: tipoExec,
    }).select("*").single();
    if (error || !data) { toast.error(error?.message ?? "Erro"); return; }
    const ex: Exercicio = {
      ...(data as Exercicio),
      imagem_url: cat.imagem_url,
      tipo_esforco: cat.tipo_esforco ?? (tipoExec === "cardio" ? "aerobico" : "anaerobico"),
      tipo_execucao: tipoExec,
    };
    setItems((arr) => [...arr, {
      ex,
      series: Array.from({ length: ex.series }, () => ({ carga: "", reps: "", feito: false, variacao: "", notas: "", feito_em: null })),
      obs: "",
    }]);
    toast.success(`${cat.nome} adicionado`);
  };


  // Valores sugeridos (sombra): histórico da MESMA variação → histórico geral →
  // padrão do exercício. Se o usuário não digitar nada, a sugestão é usada como
  // valor real ao salvar.
  const sugestao = (it: ExSession, idx: number): { carga: string | null; reps: string | null } => {
    const tipo = it.ex.tipo_execucao ?? "carga_reps";
    const varia = (it.series[idx]?.variacao ?? "").trim();
    const ult =
      ultimosValores.get(`${it.ex.nome}|${varia}|${idx + 1}`) ??
      ultimosValores.get(`${it.ex.nome}|${varia}|*`) ??
      (varia === "" ? ultimosValores.get(`${it.ex.nome}||${idx + 1}`) : undefined);
    return {
      carga: tipo === "tempo" ? null : (ult?.carga ?? null),
      reps: ult?.reps ?? (it.ex.reps || null),
    };
  };

  const totalFeitas = useMemo(() => items.reduce((acc, it) => acc + it.series.filter((s) => s.feito).length, 0), [items]);
  const totalSeries = useMemo(() => items.reduce((acc, it) => acc + it.series.length, 0), [items]);

  const iniciar = () => {
    setInicio(new Date());
    setNow(new Date());
  };

  const concluir = async () => {
    if (!inicio) { toast.error("Inicie o treino primeiro."); return; }
    if (totalFeitas === 0) { toast.error("Marque pelo menos uma série como feita."); return; }
    setSalvando(true);
    const finalizadoEm = new Date();
    const hoje = new Date().toISOString().slice(0, 10);

    // Peso para cálculo de calorias: última pesagem → meta → fallback 70
    const { data: pesagem } = await supabase
      .from("pesagens").select("peso").eq("user_id", userId)
      .order("data", { ascending: false }).limit(1).maybeSingle();
    const pesoKg = pesagem?.peso ? Number(pesagem.peso) : 70;

    // Valores efetivos: o que foi digitado, ou a sugestão exibida em sombra
    const efetivo = (it: ExSession, s: SerieState, i: number) => {
      const sug = sugestao(it, i);
      const cargaStr = (s.carga || sug.carga || "").replace(",", ".");
      const repsStr = s.reps || sug.reps || "";
      const carga = cargaStr ? Number(cargaStr) : null;
      const reps = repsStr ? parseInt(repsStr) : null;
      return {
        carga: carga != null && Number.isFinite(carga) ? carga : null,
        reps: reps != null && Number.isFinite(reps) ? reps : null,
      };
    };

    // Calcular métricas
    const seriesParaMetricas: SerieFinalizada[] = items.flatMap((it) =>
      it.series
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => s.feito && s.feito_em)
        .map(({ s, i }) => ({
          exercicio_id: it.ex.id,
          ordem: it.ex.ordem,
          tipo_esforco: it.ex.tipo_esforco ?? "anaerobico",
          tipo_execucao: it.ex.tipo_execucao ?? "carga_reps",
          reps: efetivo(it, s, i).reps,
          feito_em: s.feito_em as string,
        }))
    );
    const metricas = calcularMetricas(seriesParaMetricas, inicio, finalizadoEm, pesoKg);

    const { data: ses, error: sErr } = await supabase.from("sessoes").insert({
      user_id: userId, treino_id: treino.id, treino_posicao: treino.posicao,
      nome: treino.nome, data: hoje,
      iniciado_em: inicio.toISOString(),
      finalizado_em: finalizadoEm.toISOString(),
      duracao_segundos: metricas.duracao_segundos,
      calorias_estimadas: metricas.calorias_estimadas,
      peso_no_treino: pesoKg,
      tempo_aerobico_seg: metricas.tempo_aerobico_seg,
      tempo_anaerobico_seg: metricas.tempo_anaerobico_seg,
      descanso_medio_seg: metricas.descanso_medio_seg,
    }).select("id").single();
    if (sErr || !ses) { setSalvando(false); toast.error(sErr?.message ?? "Erro ao salvar"); return; }

    const rows = items.flatMap((it) =>
      it.series.map((s, i) => {
        const eff = efetivo(it, s, i);
        const tipo = it.ex.tipo_execucao ?? "carga_reps";
        const unidade = tipo === "carga_reps" ? unidadeCarga(s.variacao || "", it.ex.nome) : "total";
        return {
          user_id: userId,
          sessao_id: ses.id,
          exercicio_nome: it.ex.nome,
          exercicio_ordem: it.ex.ordem,
          serie_num: i + 1,
          carga: eff.carga,
          carga_unidade: unidade,
          carga_total: cargaTotal(eff.carga, unidade),
          reps: eff.reps,
          feito: s.feito,
          feito_em: s.feito_em,
          variacao: s.variacao || "",
          notas: it.obs || s.notas || "",
        };
      })
    );
    if (rows.length > 0) {
      const { error: rErr } = await supabase.from("sessao_series").insert(rows);
      if (rErr) { setSalvando(false); toast.error(rErr.message); return; }
    }
    // clear draft
    await supabase.from("rascunhos").delete().eq("user_id", userId).eq("treino_posicao", treino.posicao);
    setSalvando(false);
    toast.success("Sessão salva!");
    navigate({ to: "/treino", search: { sessao: String(ses.id) } });
  };

  return (
    <div className={`space-y-5 ${inicio ? "pb-24" : ""}`}>
      <header className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onVoltar}><ChevronLeft className="h-4 w-4" /></Button>
        <div className="flex-1 min-w-0">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Treino {treino.posicao}</div>
          <h1 className="text-2xl font-display font-bold truncate">{treino.nome}</h1>
        </div>
        <div className="text-right text-xs text-muted-foreground shrink-0">
          <div className="font-mono text-primary text-sm">{totalFeitas}/{totalSeries}</div>
          {draftSaved && <div className="flex items-center justify-end gap-1"><Save className="h-3 w-3" />salvo</div>}
        </div>
      </header>

      {inicio && (
        <div className="sticky top-0 z-10 -mx-4 px-4 py-2 bg-background/95 backdrop-blur border-b border-border flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onVoltar}
            className="shrink-0 h-8 w-8 rounded-md border border-border text-muted-foreground hover:text-foreground hover:border-primary flex items-center justify-center transition-colors"
            aria-label="Voltar para a lista de treinos"
            title="Voltar (treino fica salvo como rascunho)"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 text-primary">
            <Timer className="h-4 w-4" />
            <span className="font-mono text-lg font-bold tabular-nums">{formatarDuracao(elapsedSeg)}</span>
          </div>
          <div className="text-xs text-muted-foreground truncate">
            iniciado às {inicio.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
          </div>
        </div>
      )}


      {!loading && items.length > 0 && !inicio && (
        <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4 text-center space-y-2">
          <p className="text-sm text-muted-foreground">Pronto para começar? O cronômetro mede duração, tempo aeróbico/anaeróbico e descanso.</p>
          <Button onClick={iniciar} className="w-full h-12 font-bold text-base shadow-lg">
            <Play className="h-5 w-5 mr-2" /> Iniciar treino
          </Button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Este treino ainda não tem exercícios. Adicione em Ajustes.
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((it) => (
            <li key={it.ex.id} className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => setLightbox(it.ex)}
                  className="shrink-0 h-9 w-9 rounded-md bg-muted border border-border overflow-hidden flex items-center justify-center hover:border-primary transition-colors"
                  aria-label={`Ver detalhes de ${it.ex.nome}`}
                  title="Ver detalhes do exercício"
                >
                  {it.ex.imagem_url ? (
                    <img src={it.ex.imagem_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Dumbbell className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <button type="button" onClick={() => setLightbox(it.ex)} className="text-left w-full">
                    <div className="font-display font-semibold hover:text-primary transition-colors">{it.ex.nome}</div>
                  </button>
                  {it.ex.variacoes && (
                    <div className="text-xs text-muted-foreground mt-0.5">{it.ex.variacoes}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => abrirVideo(it.ex.termos_youtube || it.ex.nome, profile?.sexo)}
                  className="shrink-0 h-7 w-7 rounded-md border border-border text-muted-foreground hover:text-primary hover:border-primary flex items-center justify-center transition-colors"
                  aria-label={`Ver vídeo de ${it.ex.nome} no YouTube`}
                  title="Ver vídeo no YouTube"
                >
                  <Play className="h-3.5 w-3.5" />
                </button>
                <ExcluirExercicioBtn nome={it.ex.nome} onConfirm={() => removeExercicio(it.ex.id)} />
              </div>

              <div className={`space-y-2 ${!inicio ? "opacity-60 pointer-events-none" : ""}`}>
                {(() => {
                  const tipo = it.ex.tipo_execucao ?? "carga_reps";
                  const labels = tipo === "tempo"
                    ? { c1: "—", c2: "Tempo (s)" }
                    : tipo === "cardio"
                    ? { c1: "Distância (km)", c2: "Tempo (min)" }
                    : { c1: "Carga", c2: "Reps" };
                  return (
                    <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_2rem] gap-2 text-[10px] uppercase tracking-wider text-muted-foreground px-1">
                      <span>#</span><span>{labels.c1}</span><span>{labels.c2}</span><span>Variação</span><span></span>
                    </div>
                  );
                })()}
                {it.series.map((s, i) => {
                  const tipo = it.ex.tipo_execucao ?? "carga_reps";
                  const sug = sugestao(it, i);
                  const unidade = tipo === "carga_reps" ? unidadeCarga(s.variacao || "", it.ex.nome) : "total";
                  const phCarga = tipo === "tempo"
                    ? "—"
                    : tipo === "cardio"
                    ? (sug.carga ? `${sug.carga} km` : "km")
                    : (sug.carga ? `${sug.carga} ${unidade === "por_lado" ? "kg/lado" : "kg"}` : (unidade === "por_lado" ? "kg/lado" : "kg"));
                  const phReps = tipo === "tempo"
                    ? (sug.reps ? `${sug.reps} s` : "seg")
                    : tipo === "cardio"
                    ? (sug.reps ? `${sug.reps} min` : "min")
                    : (sug.reps ?? it.ex.reps);
                  const cargaDisabled = tipo === "tempo";
                  const cargaNum = Number((s.carga || sug.carga || "").replace(",", "."));
                  const total = tipo === "carga_reps" && unidade === "por_lado" && Number.isFinite(cargaNum) && cargaNum > 0
                    ? cargaNum * 2 : null;
                  return (
                  <div key={i} className={`rounded-lg px-1 py-1 ${s.feito ? "bg-primary/10" : ""}`}>
                    <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_2rem] gap-2 items-center">
                      <button
                        onClick={() => updateSerie(it.ex.id, i, { feito: !s.feito })}
                        className={`h-9 w-8 rounded-md border flex items-center justify-center text-xs font-mono shrink-0 ${s.feito ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground"}`}
                      >
                        {s.feito ? <Check className="h-4 w-4" /> : i + 1}
                      </button>
                      <Input inputMode="decimal" placeholder={phCarga} value={cargaDisabled ? "" : s.carga} disabled={cargaDisabled} onChange={(e) => updateSerie(it.ex.id, i, { carga: e.target.value })} className="h-9 min-w-0" />
                      <Input inputMode="numeric" placeholder={phReps} value={s.reps} onChange={(e) => updateSerie(it.ex.id, i, { reps: e.target.value })} className="h-9 min-w-0" />
                      {variacoesDisponiveis(it.ex).length > 0 ? (
                        <Select
                          value={s.variacao || "__padrao__"}
                          onValueChange={(v) => setVariacao(it.ex.id, i, v === "__padrao__" ? "" : v)}
                        >
                          <SelectTrigger className="h-9 min-w-0 text-xs">
                            <SelectValue placeholder="Variação" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__padrao__">Padrão</SelectItem>
                            {variacoesDisponiveis(it.ex).map((v) => (
                              <SelectItem key={v} value={v}>{v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        // Texto livre: digitar NÃO limpa carga/reps já preenchidos
                        <Input placeholder="Variação" value={s.variacao} onChange={(e) => updateSerie(it.ex.id, i, { variacao: e.target.value })} className="h-9 min-w-0 text-xs" />
                      )}
                      <button onClick={() => removeSerie(it.ex.id, i)} className="text-muted-foreground hover:text-destructive p-1 flex items-center justify-center"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    {tipo === "carga_reps" && (
                      <div className="pl-[2.5rem] pt-0.5 text-[10px] text-muted-foreground">
                        {rotuloCarga(unidade)}
                        {total != null && <> · total {total.toLocaleString("pt-BR")} kg</>}
                      </div>
                    )}
                  </div>
                  );
                })}
                <Button size="sm" variant="ghost" onClick={() => addSerie(it.ex.id)} className="w-full text-muted-foreground">
                  <Plus className="h-4 w-4 mr-1" /> Adicionar série
                </Button>
                <Textarea
                  value={it.obs}
                  onChange={(e) => updateObs(it.ex.id, e.target.value)}
                  placeholder="Observação (opcional) — ex.: sentiu dor, ajustou pegada, próxima sessão subir carga…"
                  className="min-h-[44px] text-xs"
                  rows={2}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!loading && (
        <AddExercicioDialog onAdd={addExercicioFromCatalogo} />
      )}


      {inicio && (
        <div className="fixed inset-x-0 bottom-[calc(65px+env(safe-area-inset-bottom))] z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:bottom-[calc(69px+env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-2xl">
            <Button onClick={concluir} disabled={salvando || items.length === 0} className="w-full h-12 font-bold text-base shadow-lg">
              {salvando ? "Salvando…" : "Finalizar treino"}
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!lightbox} onOpenChange={(v) => !v && setLightbox(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{lightbox?.nome}</DialogTitle>
          </DialogHeader>
          {lightbox && (
            <div className="space-y-4">
              {lightbox.imagem_url ? (
                <div className="w-full max-h-[50vh] bg-muted rounded-md overflow-hidden">
                  <ImagemExercicio src={lightbox.imagem_url} alt={lightbox.nome} className="w-full h-full" imgClassName="max-h-[50vh] object-contain" />
                </div>
              ) : (
                <div className="aspect-video rounded-md bg-muted flex items-center justify-center">
                  <Dumbbell className="h-10 w-10 text-muted-foreground/40" />
                </div>
              )}
              {lightbox.execucao && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Como fazer</h3>
                  <p className="text-sm whitespace-pre-line">{lightbox.execucao}</p>
                </div>
              )}
              {lightbox.dicas && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Dicas</h3>
                  <p className="text-sm whitespace-pre-line">{lightbox.dicas}</p>
                </div>
              )}
              {lightbox.variacoes_catalogo && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Variações</h3>
                  <p className="text-sm whitespace-pre-line">{lightbox.variacoes_catalogo}</p>
                </div>
              )}
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => abrirVideo(lightbox.termos_youtube || lightbox.nome, profile?.sexo)}
              >
                <Play className="h-4 w-4 mr-1.5" /> Ver vídeo no YouTube
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}

function ExcluirExercicioBtn({ nome, onConfirm }: { nome: string; onConfirm: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 h-7 w-7 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive flex items-center justify-center transition-colors"
        aria-label={`Excluir ${nome}`}
        title="Excluir exercício"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir exercício?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove <strong>{nome}</strong> deste treino. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => onConfirm()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type CatItem = { id: string; nome: string; grupo_muscular: string; imagem_url: string | null; tipo_esforco: TipoEsforco; tipo_execucao: TipoExecucao };

function AddExercicioDialog({ onAdd }: { onAdd: (cat: { id: string; nome: string; imagem_url: string | null; tipo_esforco?: TipoEsforco; tipo_execucao?: TipoExecucao }) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState("");
  const [adding, setAdding] = useState<string | null>(null);

  const { data: catalogo = [], isLoading } = useQuery({
    queryKey: ["exercicios-catalogo-pick"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercicios_catalogo")
        .select("id,nome,grupo_muscular,imagem_url,tipo_esforco,tipo_execucao")
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return (data ?? []).map((c) => {
        const te = (c as { tipo_execucao?: string }).tipo_execucao;
        return {
          ...c,
          tipo_esforco: ((c as { tipo_esforco?: string }).tipo_esforco === "aerobico" ? "aerobico" : "anaerobico") as TipoEsforco,
          tipo_execucao: (te === "tempo" || te === "cardio" ? te : "carga_reps") as TipoExecucao,
        };
      }) as CatItem[];
    },
    enabled: open,
  });

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return catalogo.slice(0, 80);
    return catalogo.filter((c) =>
      c.nome.toLowerCase().includes(q) || c.grupo_muscular?.toLowerCase().includes(q)
    ).slice(0, 80);
  }, [catalogo, busca]);

  const handleAdd = async (c: CatItem) => {
    setAdding(c.id);
    try {
      await onAdd({ id: c.id, nome: c.nome, imagem_url: c.imagem_url, tipo_esforco: c.tipo_esforco, tipo_execucao: c.tipo_execucao });
      setOpen(false);
      setBusca("");
    } finally {
      setAdding(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full h-11 border-dashed">
          <Plus className="h-4 w-4 mr-1" /> Adicionar exercício
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg p-0 gap-0">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="text-base">Adicionar exercício</DialogTitle>
        </DialogHeader>
        <div className="px-4 pb-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              autoFocus
              placeholder="Buscar por nome ou grupo..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <div className="max-h-[60vh] overflow-y-auto px-2 pb-4">
          {isLoading ? (
            <p className="text-sm text-muted-foreground px-3 py-4">Carregando catálogo…</p>
          ) : filtrados.length === 0 ? (
            <p className="text-sm text-muted-foreground px-3 py-4">Nenhum exercício encontrado.</p>
          ) : (
            <ul className="space-y-1">
              {filtrados.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={adding === c.id}
                    onClick={() => handleAdd(c)}
                    className="w-full flex items-center gap-3 rounded-lg p-2 hover:bg-muted text-left disabled:opacity-50"
                  >
                    <div className="shrink-0 h-10 w-10 rounded-md bg-muted border border-border overflow-hidden flex items-center justify-center">
                      {c.imagem_url ? (
                        <img src={c.imagem_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Dumbbell className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{c.nome}</div>
                      <div className="text-xs text-muted-foreground truncate">{c.grupo_muscular}</div>
                    </div>
                    {adding === c.id ? (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : (
                      <Plus className="h-4 w-4 text-muted-foreground" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
