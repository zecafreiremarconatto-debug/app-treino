import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dataBR, dataLocal } from "@/lib/nutricao-calc";

type Ultima = { peso: number; data: string; gordura: number | null; cintura: number | null } | null;

export function PesagemForm({ userId, ultima, onSaved }: { userId: string; ultima: Ultima; onSaved: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [peso, setPeso] = useState("");
  const [gordura, setGordura] = useState("");
  const [cintura, setCintura] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setPeso(ultima ? String(ultima.peso) : "");
  }, [ultima]);

  const salvar = async () => {
    if (!+peso) { toast.error("Informe o peso."); return; }
    setSalvando(true);
    const { error } = await supabase.from("pesagens").insert({
      user_id: userId,
      data: dataLocal(),
      peso: +peso,
      gordura: gordura ? +gordura : null,
      cintura: cintura ? +cintura : null,
    });
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Pesagem registrada");
    setAberto(false);
    onSaved();
  };

  if (!aberto) {
    return (
      <button onClick={() => setAberto(true)}
        className="w-full rounded-2xl border border-dashed border-border bg-card/50 p-3 text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">
        + Registrar peso de hoje{ultima ? ` (último: ${Number(ultima.peso).toLocaleString("pt-BR")} kg em ${dataBR(ultima.data)})` : ""}
      </button>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1.5"><Label>Peso (kg)</Label><Input type="number" inputMode="decimal" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Gordura %</Label><Input type="number" inputMode="decimal" step="0.1" value={gordura} onChange={(e) => setGordura(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Cintura cm</Label><Input type="number" inputMode="decimal" step="0.1" value={cintura} onChange={(e) => setCintura(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
        <Button onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
      </div>
    </div>
  );
}
