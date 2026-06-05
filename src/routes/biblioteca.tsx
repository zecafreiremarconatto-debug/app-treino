import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Search, ImageIcon, Youtube, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { TreinosProntosPage } from "@/routes/treinos-prontos";

export const Route = createFileRoute("/biblioteca")({
  validateSearch: (s: Record<string, unknown>) => ({ as: typeof s.as === "string" ? s.as : undefined }),
  component: () => (
    <AuthGate>
      <AppShell>
        <BibliotecaPage />
      </AppShell>
    </AuthGate>
  ),
});

type ExCat = {
  id: string;
  nome: string;
  grupo_muscular: string;
  grupo_secundario: string | null;
  nivel: string;
  equipamento: string[] | null;
  imagem_url: string | null;
  execucao: string | null;
  dicas: string | null;
  variacoes: string | null;
  termos_youtube: string | null;
  ativo: boolean;
};

const NIVEIS = ["Iniciante", "Intermediário", "Avançado"] as const;

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function BibliotecaPage() {
  const { data: exercicios = [], isLoading } = useQuery({
    queryKey: ["exercicios_catalogo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercicios_catalogo")
        .select("id, nome, grupo_muscular, grupo_secundario, nivel, equipamento, imagem_url, execucao, dicas, variacoes, termos_youtube, ativo")
        .eq("ativo", true)
        .order("ordem_listagem")
        .order("nome")
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as ExCat[];
    },
  });

  const [busca, setBusca] = useState("");
  const buscaD = useDebounced(busca, 200);
  const [grupo, setGrupo] = useState<string>("todos");
  const [niveis, setNiveis] = useState<string[]>([]);
  const [equips, setEquips] = useState<string[]>([]);
  const [selected, setSelected] = useState<ExCat | null>(null);

  const grupos = useMemo(
    () => Array.from(new Set(exercicios.map((e) => e.grupo_muscular))).sort(),
    [exercicios],
  );
  const equipamentos = useMemo(() => {
    const set = new Set<string>();
    exercicios.forEach((e) => {
      if (niveis.length && !niveis.includes(e.nivel)) return;
      (e.equipamento ?? []).forEach((eq) => set.add(eq));
    });
    return Array.from(set).sort();
  }, [exercicios, niveis]);

  // remove equipamentos selecionados que não existem mais para os níveis ativos
  useEffect(() => {
    setEquips((prev) => prev.filter((e) => equipamentos.includes(e)));
  }, [equipamentos]);

  const filtered = useMemo(() => {
    const term = buscaD.trim().toLowerCase();
    return exercicios.filter((e) => {
      if (grupo !== "todos" && e.grupo_muscular !== grupo) return false;
      if (niveis.length && !niveis.includes(e.nivel)) return false;
      if (equips.length && !(e.equipamento ?? []).some((x) => equips.includes(x))) return false;
      if (term && !e.nome.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [exercicios, buscaD, grupo, niveis, equips]);

  const toggle = (arr: string[], v: string, set: (s: string[]) => void) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <div className="space-y-4">
      <ViewingAsBanner />
      <header>
        <h1 className="text-3xl font-display font-bold">Treinos</h1>
        <p className="text-sm text-muted-foreground">Catálogo de exercícios e treinos prontos</p>
      </header>

      <Tabs defaultValue="exercicios" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-10">
          <TabsTrigger value="exercicios">Exercícios</TabsTrigger>
          <TabsTrigger value="prontos">Treinos Prontos</TabsTrigger>
        </TabsList>

        <TabsContent value="exercicios" className="space-y-4">
          <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-background/95 backdrop-blur border-b border-border space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar exercício…"
                className="pl-9"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>

            <div className="-mx-1 px-1 overflow-x-auto">
              <div className="flex gap-1.5 w-max">
                <button
                  onClick={() => setGrupo("todos")}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap",
                    grupo === "todos"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  Todos
                </button>
                {grupos.map((g) => (
                  <button
                    key={g}
                    onClick={() => setGrupo(g)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap",
                      grupo === g
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">Nível</span>
                <div className="flex flex-wrap gap-1.5 flex-1">
                  {NIVEIS.map((n) => {
                    const on = niveis.includes(n);
                    return (
                      <button
                        key={n}
                        onClick={() => toggle(niveis, n, setNiveis)}
                        className={cn(
                          "px-3 py-1 rounded-full text-xs font-semibold border transition-colors",
                          on
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-card border-border text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
                {(niveis.length > 0 || equips.length > 0 || grupo !== "todos" || busca) && (
                  <button
                    onClick={() => { setNiveis([]); setEquips([]); setGrupo("todos"); setBusca(""); }}
                    className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 shrink-0"
                  >
                    <X className="h-3 w-3" /> Limpar
                  </button>
                )}
              </div>

              {niveis.length > 0 && equipamentos.length > 0 && (
                <div className="flex items-start gap-2 pt-1 border-t border-border/50">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0 mt-2">Tipo</span>
                  <div className="flex flex-wrap gap-1.5 flex-1 pt-1">
                    {equipamentos.map((eq) => {
                      const on = equips.includes(eq);
                      return (
                        <button
                          key={eq}
                          onClick={() => toggle(equips, eq, setEquips)}
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[11px] border transition-colors",
                            on
                              ? "bg-accent text-accent-foreground border-accent"
                              : "bg-card border-border text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {eq}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>


          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">Nenhum exercício encontrado.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">{filtered.length} exercício(s)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => setSelected(e)}
                    className="text-left rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-colors"
                  >
                    <div className="aspect-video bg-muted flex items-center justify-center overflow-hidden">
                      {e.imagem_url ? (
                        <img src={e.imagem_url} alt={e.nome} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <ImageIcon className="h-10 w-10 text-muted-foreground/40" />
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="font-semibold leading-tight line-clamp-2">{e.nome}</div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">{e.grupo_muscular}</Badge>
                        <Badge variant="outline" className="text-[10px]">{e.nivel}</Badge>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="prontos">
          <TreinosProntosPage />
        </TabsContent>
      </Tabs>

      <ExercicioModal item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ExercicioModal({ item, onClose }: { item: ExCat | null; onClose: () => void }) {
  const { profile } = useAuth();
  const [pickerOpen, setPickerOpen] = useState(false);
  if (!item) return null;
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${item.termos_youtube || item.nome} ${profile?.sexo ?? ""} academia`.trim(),
  )}`;

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{item.nome}</DialogTitle><DialogDescription className="sr-only">Detalhes do exercício</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="aspect-video rounded-xl bg-muted overflow-hidden flex items-center justify-center">
              {item.imagem_url ? (
                <img src={item.imagem_url} alt={item.nome} className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="h-12 w-12 text-muted-foreground/40" />
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary">{item.grupo_muscular}</Badge>
              {item.grupo_secundario && <Badge variant="outline">{item.grupo_secundario}</Badge>}
              <Badge variant="outline">{item.nivel}</Badge>
              {(item.equipamento ?? []).map((eq) => (
                <Badge key={eq} variant="outline" className="text-[10px]">{eq}</Badge>
              ))}
            </div>
            {item.execucao && <Section title="Como fazer" text={item.execucao} />}
            {item.dicas && <Section title="Dicas" text={item.dicas} />}
            {item.variacoes && <Section title="Variações" text={item.variacoes} />}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="secondary" asChild className="w-full sm:w-auto">
              <a href={yt} target="_blank" rel="noreferrer"><Youtube className="h-4 w-4 mr-1.5" />Ver vídeo no YouTube</a>
            </Button>
            <Button onClick={() => setPickerOpen(true)} className="w-full sm:w-auto font-semibold">
              <Plus className="h-4 w-4 mr-1.5" />Adicionar a um treino meu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {pickerOpen && (
        <TreinoPicker
          exercicio={item}
          onClose={() => setPickerOpen(false)}
          onAdded={() => { setPickerOpen(false); onClose(); }}
        />
      )}
    </>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">{title}</h3>
      <p className="text-sm whitespace-pre-line">{text}</p>
    </div>
  );
}

function TreinoPicker({
  exercicio, onClose, onAdded,
}: { exercicio: ExCat; onClose: () => void; onAdded: () => void }) {
  const { effectiveUserId } = useEffectiveUserId();
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const { data: treinos = [], isLoading, refetch } = useQuery({
    queryKey: ["treinos-picker", effectiveUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos").select("id, nome, posicao")
        .eq("user_id", effectiveUserId)
        .order("posicao");
      if (error) throw error;
      return data ?? [];
    },
  });

  const addToTreino = async (treinoId: string) => {
    setSaving(true);
    const { data: maxRow } = await supabase
      .from("exercicios").select("ordem").eq("treino_id", treinoId)
      .order("ordem", { ascending: false }).limit(1).maybeSingle();
    const ordem = ((maxRow?.ordem as number | undefined) ?? 0) + 1;
    const { error } = await supabase.from("exercicios").insert({
      user_id: effectiveUserId,
      treino_id: treinoId,
      ordem,
      nome: exercicio.nome,
      series: 3,
      reps: "8-10",
      variacoes: exercicio.variacoes ?? "",
      catalogo_id: exercicio.id,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Exercício adicionado");
    onAdded();
  };

  const criarEAdicionar = async () => {
    const nome = novoNome.trim();
    if (!nome) { toast.error("Dê um nome ao treino"); return; }
    setSaving(true);
    const nextPos = treinos.reduce((m, t) => Math.max(m, (t.posicao as number) ?? 0), 0) + 1;
    const { data: novo, error } = await supabase.from("treinos")
      .insert({ user_id: effectiveUserId, nome, posicao: nextPos })
      .select("id").single();
    if (error || !novo) { setSaving(false); toast.error(error?.message ?? "Erro ao criar treino"); return; }
    await refetch();
    await addToTreino(novo.id as string);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar exercício</DialogTitle>
          <DialogDescription className="sr-only">Crie um novo treino ou adicione a um existente</DialogDescription>
        </DialogHeader>

        {creating ? (
          <div className="space-y-3">
            <label className="text-sm font-medium">Nome do novo treino</label>
            <Input
              autoFocus
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              placeholder="Ex: Treino A — Peito e Tríceps"
              onKeyDown={(e) => { if (e.key === "Enter") criarEAdicionar(); }}
            />
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="ghost" onClick={() => setCreating(false)} disabled={saving}>Voltar</Button>
              <Button onClick={criarEAdicionar} disabled={saving}>
                {saving ? "Criando…" : "Criar e adicionar"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => setCreating(true)}
              disabled={saving}
            >
              <Plus className="h-4 w-4 mr-2" />Criar novo treino
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-background px-2 text-muted-foreground">ou adicionar a um existente</span>
              </div>
            </div>

            {isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : treinos.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                Você ainda não tem treinos.
              </p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-auto">
                {treinos.map((t) => (
                  <li key={t.id as string}>
                    <button
                      disabled={saving}
                      onClick={() => addToTreino(t.id as string)}
                      className="w-full text-left rounded-xl border border-border bg-card p-3 hover:border-primary/50 transition-colors disabled:opacity-50"
                    >
                      <div className="text-xs text-muted-foreground">Treino {t.posicao as number}</div>
                      <div className="font-semibold">{t.nome as string}</div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
