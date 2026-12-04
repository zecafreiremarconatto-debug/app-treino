import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BookOpen, Loader2, Minus, Plus, Sparkles, SquarePen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { gerarPreviaTreino, salvarTreinoIA, type TreinoIA } from "@/lib/treino-ia";
import { cn } from "@/lib/utils";

const FOCOS = ["Peito + Tríceps", "Costas + Bíceps", "Pernas", "Glúteo", "Ombro", "Corpo todo", "Core + Abdômen", "Cardio / HIIT", "Braços", "Posterior + Glúteo"];
const DURACOES = [30, 45, 60, 75];
const LOCAIS = [{ l: "Academia completa", v: "academia completa" }, { l: "Casa", v: "casa, sem equipamento" }, { l: "Halteres", v: "halteres e banco" }];
const ETAPAS = ["Lendo seu histórico e cargas…", "Lembrando suas restrições…", "Escolhendo os exercícios…", "Ajustando séries e repetições…"];

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95",
        on ? "border-primary bg-primary text-primary-foreground shadow-[0_0_18px_-4px_var(--primary)]" : "bg-card hover:border-primary/60")}>
      {children}
    </button>
  );
}

export function NovoTreino({ open, onOpenChange, userId, alunoId, podeIA, onCreated }: {
  open: boolean; onOpenChange: (o: boolean) => void; userId: string; alunoId?: string; podeIA: boolean; onCreated: () => void;
}) {
  const navigate = useNavigate();
  const [passo, setPasso] = useState<"menu" | "ia" | "gerando" | "previa">("menu");
  const [focos, setFocos] = useState<string[]>([]);
  const [livre, setLivre] = useState("");
  const [dur, setDur] = useState(45);
  const [local, setLocal] = useState(LOCAIS[0].v);
  const [previa, setPrevia] = useState<TreinoIA | null>(null);
  const [ajuste, setAjuste] = useState("");
  const [etapa, setEtapa] = useState(0);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { if (open) setPasso("menu"); }, [open]);
  useEffect(() => {
    if (passo !== "gerando") return;
    const t = setInterval(() => setEtapa((e) => (e + 1) % ETAPAS.length), 1800);
    return () => clearInterval(t);
  }, [passo]);

  const foco = [...focos, livre.trim()].filter(Boolean).join(" + ");
  const gerar = async (comAjuste?: string) => {
    if (!foco) { toast.error("Escolha pelo menos um foco"); return; }
    setPasso("gerando"); setEtapa(0);
    try {
      setPrevia(await gerarPreviaTreino({ foco, duracao_min: dur, equipamentos: local, aluno_id: alunoId, ajuste: comAjuste || undefined }));
      setAjuste(""); setPasso("previa");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao gerar"); setPasso("ia");
    }
  };
  const salvar = async () => {
    if (!previa) return;
    setSalvando(true);
    try {
      const r = await salvarTreinoIA(previa, alunoId);
      toast.success(`Treino salvo: ${r.totalExercicios} exercícios`);
      onOpenChange(false); onCreated();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar"); }
    finally { setSalvando(false); }
  };
  const emBranco = async () => {
    const { data: ult } = await supabase.from("treinos").select("posicao").eq("user_id", userId).order("posicao", { ascending: false }).limit(1).maybeSingle();
    const { error } = await supabase.from("treinos").insert({ user_id: userId, posicao: (ult?.posicao ?? 0) + 1, nome: "Novo treino" });
    if (error) { toast.error(error.message); return; }
    toast.success("Treino criado — toque em Editar para montar");
    onOpenChange(false); onCreated();
  };
  const mexer = (i: number, d: number) => setPrevia((p) => p && { ...p, exercicios: p.exercicios.map((e, k) => k === i ? { ...e, series: Math.min(12, Math.max(1, e.series + d)) } : e) });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[92vh] overflow-y-auto rounded-t-3xl px-4 pb-10">
        <SheetHeader className="text-left"><SheetTitle>{passo === "previa" ? "Seu treino" : "Novo treino"}</SheetTitle></SheetHeader>

        {passo === "menu" && (
          <div className="mt-4 grid gap-3">
            {podeIA && (
              <button onClick={() => setPasso("ia")} className="surface-sport rounded-2xl border border-primary/60 p-5 text-left ring-accent-glow">
                <Sparkles className="h-7 w-7 text-primary" />
                <p className="mt-2 font-display text-2xl font-extrabold">Montar com IA</p>
                <p className="text-sm text-muted-foreground">Responde em 3 toques. Usa seu histórico, cargas e lesões.</p>
              </button>
            )}
            <button onClick={() => { onOpenChange(false); navigate({ to: "/treinos-prontos" }); }} className="surface-sport rounded-2xl border p-5 text-left">
              <BookOpen className="h-7 w-7 text-primary" />
              <p className="mt-2 font-display text-2xl font-extrabold">Treinos prontos</p>
              <p className="text-sm text-muted-foreground">Modelos de academia e casa, por objetivo.</p>
            </button>
            <button onClick={emBranco} className="surface-sport rounded-2xl border p-5 text-left">
              <SquarePen className="h-7 w-7 text-primary" />
              <p className="mt-2 font-display text-2xl font-extrabold">Em branco</p>
              <p className="text-sm text-muted-foreground">Monte do zero escolhendo cada exercício.</p>
            </button>
          </div>
        )}

        {passo === "ia" && (
          <div className="mt-4 space-y-5">
            <section><p className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">Foco (pode escolher mais de um)</p>
              <div className="flex flex-wrap gap-2">{FOCOS.map((f) => <Chip key={f} on={focos.includes(f)} onClick={() => setFocos((a) => a.includes(f) ? a.filter((x) => x !== f) : [...a, f])}>{f}</Chip>)}</div>
              <Input className="mt-2" placeholder="Ou escreva: ex. foco em glúteo, sem agachamento" value={livre} onChange={(e) => setLivre(e.target.value)} />
            </section>
            <section><p className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">Tempo</p>
              <div className="flex gap-2">{DURACOES.map((d) => <Chip key={d} on={dur === d} onClick={() => setDur(d)}>{d} min</Chip>)}</div></section>
            <section><p className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">Onde</p>
              <div className="flex flex-wrap gap-2">{LOCAIS.map((l) => <Chip key={l.v} on={local === l.v} onClick={() => setLocal(l.v)}>{l.l}</Chip>)}</div></section>
            <p className="text-xs text-muted-foreground">Tem lesão ou algo para evitar? Anote em Ajustes › Memória do treinador — a IA respeita sempre.</p>
            <Button size="lg" className="w-full" onClick={() => gerar()} disabled={!foco}><Sparkles className="h-5 w-5" />Gerar treino</Button>
            <button onClick={() => setPasso("menu")} className="w-full text-sm text-muted-foreground">Voltar</button>
          </div>
        )}

        {passo === "gerando" && (
          <div className="flex h-[60vh] flex-col items-center justify-center gap-5 text-center">
            <div className="relative"><div className="absolute inset-0 animate-ping rounded-full bg-primary/30" /><div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-primary text-primary-foreground"><Sparkles className="h-9 w-9" /></div></div>
            <p className="font-display text-2xl font-extrabold">Montando seu treino</p>
            <p className="text-sm text-muted-foreground transition-all">{ETAPAS[etapa]}</p>
          </div>
        )}

        {passo === "previa" && previa && (
          <div className="mt-3 space-y-4">
            <div className="surface-sport rounded-2xl border border-primary/50 p-4">
              <p className="font-display text-2xl font-extrabold leading-tight">{previa.nome}</p>
              <p className="mt-1 text-xs text-muted-foreground">{previa.exercicios.length} exercícios · ~{previa.exercicios.reduce((a, e) => a + e.series, 0) * 3} min</p>
              {previa.observacao && <p className="mt-2 text-sm">{previa.observacao}</p>}
            </div>
            <ul className="space-y-2">
              {previa.exercicios.map((e, i) => (
                <li key={i} className="surface-sport flex items-center gap-2 rounded-2xl border p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">{e.nome}</p>
                    <p className="text-xs text-muted-foreground">{/[a-zA-Z]/.test(e.reps) ? e.reps : `${e.reps} reps`}{!e.no_catalogo && " · fora da biblioteca"}</p>
                  </div>
                  <div className="flex items-center rounded-xl border"><button aria-label="Menos" className="px-2" onClick={() => mexer(i, -1)}><Minus className="h-4 w-4" /></button><span className="w-6 text-center text-sm font-bold">{e.series}</span><button aria-label="Mais" className="px-2" onClick={() => mexer(i, 1)}><Plus className="h-4 w-4" /></button></div>
                  <button aria-label="Remover" onClick={() => setPrevia((p) => p && { ...p, exercicios: p.exercicios.filter((_, k) => k !== i) })} className="p-1"><Trash2 className="h-4 w-4 text-destructive" /></button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2"><Input placeholder="Ajustar: menos ombro, mais glúteo…" value={ajuste} onChange={(e) => setAjuste(e.target.value)} /><Button variant="secondary" disabled={!ajuste.trim()} onClick={() => gerar(ajuste)}>Refazer</Button></div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => gerar()}>Gerar outro</Button>
              <Button className="flex-[2]" size="lg" onClick={salvar} disabled={salvando || !previa.exercicios.length}>{salvando ? <Loader2 className="h-5 w-5 animate-spin" /> : "Salvar treino"}</Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
