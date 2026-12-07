import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Minus, Plus, Repeat2, Search, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { sugerirTroca, type OpcaoTroca } from "@/lib/treino-ia";
import { Miniatura } from "@/components/treino/Miniatura";

type Ex = { id: string; ordem: number; nome: string; series: number; reps: string; catalogo_id: string | null };

export function EditarTreino({
  treino, userId, open, onOpenChange, onChanged, podeIA, alunoId,
}: {
  treino: { id: string; nome: string };
  userId: string; open: boolean; onOpenChange: (o: boolean) => void;
  onChanged: () => void; podeIA: boolean; alunoId?: string;
}) {
  const qc = useQueryClient();
  const key = ["exercicios-treino", treino.id];
  const { data: exs = [], isLoading } = useQuery({
    queryKey: key, enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("exercicios")
        .select("id, ordem, nome, series, reps, catalogo_id").eq("treino_id", treino.id).order("ordem");
      if (error) throw error;
      return data as Ex[];
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ["resumo-treinos", userId] }); onChanged(); };

  const [nome, setNome] = useState(treino.nome);
  const [trocando, setTrocando] = useState<string | null>(null);
  const [opcoes, setOpcoes] = useState<OpcaoTroca[] | null>(null);
  const [carregandoTroca, setCarregandoTroca] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [busca, setBusca] = useState("");
  const [confirmaExcluir, setConfirmaExcluir] = useState(false);

  const salvarNome = async () => {
    const n = nome.trim();
    if (!n || n === treino.nome) return;
    const { error } = await supabase.from("treinos").update({ nome: n }).eq("id", treino.id);
    if (error) toast.error(error.message); else { toast.success("Nome salvo"); onChanged(); }
  };
  const upd = async (id: string, patch: Partial<Ex>) => {
    const { error } = await supabase.from("exercicios").update(patch).eq("id", id);
    if (error) toast.error(error.message); else refresh();
  };
  const mover = async (i: number, dir: -1 | 1) => {
    const a = exs[i], b = exs[i + dir];
    if (!a || !b) return;
    await Promise.all([
      supabase.from("exercicios").update({ ordem: b.ordem }).eq("id", a.id),
      supabase.from("exercicios").update({ ordem: a.ordem }).eq("id", b.id),
    ]);
    refresh();
  };
  const remover = async (id: string) => {
    const { error } = await supabase.from("exercicios").delete().eq("id", id);
    if (error) toast.error(error.message); else refresh();
  };
  const pedirTroca = async (e: Ex) => {
    setTrocando(e.id); setOpcoes(null); setCarregandoTroca(true);
    try {
      setOpcoes(await sugerirTroca({
        exercicio: e.nome, treino_nome: treino.nome,
        outros: exs.filter((x) => x.id !== e.id).map((x) => x.nome), aluno_id: alunoId,
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro"); setTrocando(null);
    } finally { setCarregandoTroca(false); }
  };
  const aplicarTroca = async (e: Ex, o: OpcaoTroca) => {
    await upd(e.id, { nome: o.nome, catalogo_id: o.catalogo_id } as Partial<Ex>);
    setTrocando(null); setOpcoes(null);
    toast.success("Exercício trocado");
  };

  const { data: resultados = [] } = useQuery({
    queryKey: ["busca-catalogo", busca], enabled: adicionando && busca.trim().length >= 2,
    queryFn: async () => {
      const { data } = await supabase.from("exercicios_catalogo").select("id, nome")
        .eq("ativo", true).ilike("nome", `%${busca.trim()}%`).limit(8);
      return (data ?? []) as { id: string; nome: string }[];
    },
  });
  const adicionar = async (c: { id: string; nome: string }) => {
    const ordem = (exs[exs.length - 1]?.ordem ?? 0) + 1;
    const { error } = await supabase.from("exercicios").insert({
      user_id: userId, treino_id: treino.id, ordem, nome: c.nome, series: 3, reps: "10-12", variacoes: "", catalogo_id: c.id,
    });
    if (error) toast.error(error.message); else { setBusca(""); setAdicionando(false); refresh(); }
  };
  const excluirTreino = async () => {
    const { error } = await supabase.from("treinos").delete().eq("id", treino.id).eq("user_id", userId);
    if (error) { toast.error(error.message); return; }
    toast.success("Treino excluído"); onOpenChange(false); onChanged();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[92vh] overflow-y-auto rounded-t-3xl px-4 pb-10">
        <SheetHeader className="text-left">
          <SheetTitle>Editar treino</SheetTitle>
        </SheetHeader>
        <div className="mt-3 space-y-4">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} onBlur={salvarNome} className="text-base font-semibold" />
          {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : (
            <ul className="space-y-2">
              {exs.map((e, i) => (
                <li key={e.id} className="surface-sport rounded-2xl border p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <Miniatura catalogoId={e.catalogo_id} nome={e.nome} />
                    <p className="flex-1 font-semibold leading-tight">{e.nome}</p>
                    <button aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)} className="p-1 text-muted-foreground disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                    <button aria-label="Descer" disabled={i === exs.length - 1} onClick={() => mover(i, 1)} className="p-1 text-muted-foreground disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center rounded-xl border">
                      <button aria-label="Menos séries" className="px-2" onClick={() => e.series > 1 && upd(e.id, { series: e.series - 1 })}><Minus className="h-4 w-4" /></button>
                      <span className="min-w-[4.5rem] text-center text-sm font-bold">{e.series} séries</span>
                      <button aria-label="Mais séries" className="px-2" onClick={() => e.series < 12 && upd(e.id, { series: e.series + 1 })}><Plus className="h-4 w-4" /></button>
                    </div>
                    <Input defaultValue={e.reps} onBlur={(ev) => ev.target.value !== e.reps && upd(e.id, { reps: ev.target.value })} className="h-11 w-24 text-center" aria-label="Repetições" />
                    <div className="ml-auto flex gap-1">
                      {podeIA && <Button size="sm" variant="secondary" onClick={() => pedirTroca(e)}><Repeat2 className="h-4 w-4" />Trocar</Button>}
                      <Button size="icon" variant="ghost" aria-label="Remover" onClick={() => remover(e.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </div>
                  {trocando === e.id && (
                    <div className="rounded-xl bg-primary/5 p-2 space-y-1.5">
                      {carregandoTroca ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Procurando substitutos…</p> : (
                        <>
                          <div className="flex items-center justify-between text-xs text-muted-foreground"><span className="flex items-center gap-1"><Sparkles className="h-3 w-3 text-primary" />Toque para trocar</span><button onClick={() => { setTrocando(null); setOpcoes(null); }}><X className="h-4 w-4" /></button></div>
                          {(opcoes ?? []).map((o) => (
                            <div key={o.nome} className="flex items-center gap-2">
                              <Miniatura catalogoId={o.catalogo_id} nome={o.nome} />
                              <button onClick={() => aplicarTroca(e, o)} className="flex-1 rounded-lg border bg-card px-3 py-2 text-left hover:border-primary">
                                <p className="text-sm font-semibold">{o.nome}</p>
                                <p className="text-xs text-muted-foreground">{o.motivo}{o.no_catalogo ? " · fora da biblioteca" : ""}</p>
                              </button>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {adicionando ? (
            <div className="space-y-2">
              <div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" /><Input autoFocus placeholder="Buscar exercício…" value={busca} onChange={(e) => setBusca(e.target.value)} className="pl-9" /></div>
              {resultados.map((c) => <div key={c.id} className="flex items-center gap-2"><Miniatura catalogoId={c.id} nome={c.nome} /><button onClick={() => adicionar(c)} className="flex-1 rounded-lg border px-3 py-3 text-left text-sm hover:border-primary">{c.nome}</button></div>)}
              <Button variant="ghost" size="sm" onClick={() => { setAdicionando(false); setBusca(""); }}>Cancelar</Button>
            </div>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => setAdicionando(true)}><Plus className="h-4 w-4" />Adicionar exercício</Button>
          )}
          <div className="pt-4 border-t">
            {confirmaExcluir ? (
              <div className="flex items-center gap-2"><span className="flex-1 text-sm">Excluir este treino? O histórico fica.</span><Button variant="secondary" size="sm" onClick={() => setConfirmaExcluir(false)}>Não</Button><Button variant="destructive" size="sm" onClick={excluirTreino}>Excluir</Button></div>
            ) : (
              <Button variant="ghost" className="text-destructive" onClick={() => setConfirmaExcluir(true)}><Trash2 className="h-4 w-4" />Excluir treino</Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
