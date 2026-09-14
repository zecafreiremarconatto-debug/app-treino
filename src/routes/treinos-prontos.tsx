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
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { Clock, Dumbbell, ImageIcon, Plus } from "lucide-react";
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

  const grupos = useMemo(() => {
    const map: Record<string, TreinoCat[]> = {};
    treinos.forEach((t) => {
      (map[t.grupo_foco] ||= []).push(t);
    });
    // Programas com sequência definida (ex: A→B→C) seguem essa ordem; o resto é alfabético.
    Object.values(map).forEach((lista) =>
      lista.sort((a, b) => {
        const sa = a.sequencia_ordem ?? 9999;
        const sb = b.sequencia_ordem ?? 9999;
        if (sa !== sb) return sa - sb;
        return a.nome.localeCompare(b.nome);
      })
    );
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
  }, [treinos]);


  return (
    <div className="space-y-4">
      <ViewingAsBanner />
      <header>
        <h1 className="text-3xl font-display font-bold">Treinos prontos</h1>
        <p className="text-sm text-muted-foreground">
          {treinos.length} modelos para começar agora
        </p>
      </header>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <Accordion type="multiple" defaultValue={grupos.map(([g]) => g)} className="space-y-2">
          {grupos.map(([grupo, lista]) => (
            <AccordionItem
              key={grupo}
              value={grupo}
              className="border border-border bg-card rounded-2xl px-4"
            >
              <AccordionTrigger className="hover:no-underline">
                <span className="font-semibold">{grupo}</span>
                <span className="text-xs text-muted-foreground ml-2">({lista.length})</span>
              </AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-2 pb-2">
                  {lista.map((t) => (
                    <li key={t.id}>
                      <button
                        onClick={() => setSelected(t)}
                        className="w-full text-left rounded-xl border border-border bg-background p-3 hover:border-primary/50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="font-semibold leading-tight">{t.nome}</div>
                          <Badge variant="outline" className="shrink-0">{t.nivel}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                          {t.duracao_estimada_min && (
                            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{t.duracao_estimada_min}min</span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Dumbbell className="h-3 w-3" />{counts[t.id] ?? 0} ex.
                          </span>
                        </div>
                        {t.descricao && (
                          <p className="text-xs text-muted-foreground mt-1.5 line-clamp-1">{t.descricao}</p>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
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
      const { data: maxT } = await supabase
        .from("treinos").select("posicao")
        .eq("user_id", effectiveUserId)
        .order("posicao", { ascending: false }).limit(1).maybeSingle();
      const proxPos = ((maxT?.posicao as number | undefined) ?? 0) + 1;
      const { data: novo, error: tErr } = await supabase
        .from("treinos")
        .insert({ user_id: effectiveUserId, posicao: proxPos, nome: item.nome })
        .select("id").single();
      if (tErr || !novo) throw tErr ?? new Error("falha ao criar treino");

      if (exercicios.length > 0) {
        const rows = exercicios.map((e, i) => {
          const seriesNum = e.series ? parseInt(String(e.series), 10) || 3 : 3;
          return {
            user_id: effectiveUserId,
            treino_id: novo.id as string,
            ordem: i + 1,
            nome: e.cat?.nome ?? "Exercício",
            series: seriesNum,
            reps: e.reps ?? "8-10",
            variacoes: e.cat?.variacoes ?? "",
            catalogo_id: e.exercicio_catalogo_id,
          };
        });
        const { error: iErr } = await supabase.from("exercicios").insert(rows);
        if (iErr) throw iErr;
      }
      toast.success(`"${item.nome}" adicionado à sua conta`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item.nome}</DialogTitle>
          <DialogDescription className="sr-only">Detalhes do treino pronto</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{item.grupo_foco}</Badge>
            <Badge variant="outline">{item.nivel}</Badge>
            {item.duracao_estimada_min && (
              <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />{item.duracao_estimada_min}min</Badge>
            )}
          </div>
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
