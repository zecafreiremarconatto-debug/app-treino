import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Brain, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TIPOS = [
  { v: "lesao", l: "Lesão / dor", ex: "Ex: dor no ombro direito" },
  { v: "restricao", l: "Evitar", ex: "Ex: não faço agachamento livre" },
  { v: "preferencia", l: "Gosto", ex: "Ex: prefiro treino curto de manhã" },
  { v: "equipamento", l: "Equipamento", ex: "Ex: tenho halteres até 20kg em casa" },
  { v: "observacao", l: "Outro", ex: "Ex: viajo toda semana" },
] as const;

export function MemoriaTreinador({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const key = ["memoria", userId];
  const [tipo, setTipo] = useState<(typeof TIPOS)[number]["v"]>("lesao");
  const [texto, setTexto] = useState("");
  const { data: itens = [] } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data } = await supabase.from("memoria_treinador").select("id, tipo, conteudo")
        .eq("user_id", userId).eq("ativo", true).order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const adicionar = async () => {
    const c = texto.trim();
    if (!c) return;
    const { error } = await supabase.from("memoria_treinador").insert({ user_id: userId, tipo, conteudo: c.slice(0, 500) });
    if (error) { toast.error(error.message); return; }
    setTexto(""); qc.invalidateQueries({ queryKey: key });
  };
  const remover = async (id: string) => {
    await supabase.from("memoria_treinador").update({ ativo: false }).eq("id", id);
    qc.invalidateQueries({ queryKey: key });
  };
  const atual = TIPOS.find((t) => t.v === tipo)!;
  return (
    <section className="surface-sport rounded-2xl border p-5 space-y-3">
      <div className="flex items-center gap-2"><Brain className="h-5 w-5 text-primary" /><h2 className="text-xl">Memória do treinador</h2></div>
      <p className="text-sm text-muted-foreground">O que o treinador virtual precisa saber de você. Ele lê isto toda vez que monta ou troca um treino.</p>
      <div className="flex flex-wrap gap-2">
        {TIPOS.map((t) => (
          <button key={t.v} onClick={() => setTipo(t.v)} className={cn("rounded-full border px-3 py-1.5 text-xs font-bold", tipo === t.v ? "border-primary bg-primary text-primary-foreground" : "bg-card")}>{t.l}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === "Enter" && adicionar()} placeholder={atual.ex} maxLength={500} />
        <Button onClick={adicionar} disabled={!texto.trim()}><Plus className="h-4 w-4" /></Button>
      </div>
      {itens.length === 0 ? <p className="text-xs text-muted-foreground">Nada anotado ainda.</p> : (
        <ul className="space-y-1.5">
          {itens.map((m) => (
            <li key={m.id} className="flex items-start gap-2 rounded-xl border bg-card/60 px-3 py-2 text-sm">
              <span className="mt-0.5 shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{TIPOS.find((t) => t.v === m.tipo)?.l ?? m.tipo}</span>
              <span className="flex-1">{m.conteudo}</span>
              <button aria-label="Remover" onClick={() => remover(m.id)} className="text-muted-foreground hover:text-destructive"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
