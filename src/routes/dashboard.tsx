import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, TrendingDown, TrendingUp, Minus, Dumbbell, Activity } from "lucide-react";
import { toast } from "sonner";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";
import { useMemo } from "react";

export const Route = createFileRoute("/dashboard")({
  component: () => (
    <AuthGate>
      <AppShell>
        <DashboardPage />
      </AppShell>
    </AuthGate>
  ),
});

type Pesagem = {
  id: string; data: string; peso: number;
  gordura: number | null; musculo: number | null; agua: number | null;
  visceral: number | null; cintura: number | null;
  tmb: number | null; idade_metabolica: number | null;
};

function DashboardPage() {
  const { user } = useAuth();
  const userId = user!.id;
  const qc = useQueryClient();

  const { data: pesagens = [] } = useQuery({
    queryKey: ["pesagens", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pesagens").select("*").eq("user_id", userId).order("data", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Pesagem[];
    },
  });

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle();
      return data;
    },
  });

  const ultima = pesagens[pesagens.length - 1];
  const primeira = pesagens[0];
  const deltaPeso = ultima && primeira ? +(ultima.peso - primeira.peso).toFixed(1) : 0;
  const distMeta = ultima && profile?.peso_meta ? +(ultima.peso - Number(profile.peso_meta)).toFixed(1) : null;

  const chartData = pesagens.map((p) => ({
    data: p.data.slice(5), peso: p.peso,
    gordura: p.gordura ?? null, musculo: p.musculo ?? null,
  }));

  return (
    <div className="space-y-6 pb-8">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Acompanhe sua evolução.</p>
        </div>
        <NovaPesagemDialog userId={userId} onSaved={() => qc.invalidateQueries({ queryKey: ["pesagens", userId] })} />
      </header>

      {pesagens.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhuma pesagem registrada ainda.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Peso atual" value={`${ultima.peso} kg`} sub={
              <DeltaBadge value={deltaPeso} unit="kg" desejaPerder={profile?.objetivo === "perder_gordura"} />
            } />
            <Stat label="Meta" value={profile?.peso_meta ? `${profile.peso_meta} kg` : "—"}
              sub={distMeta !== null ? <span className="text-xs text-muted-foreground">{Math.abs(distMeta)} kg restantes</span> : null} />
            <Stat label="Gordura" value={ultima.gordura != null ? `${ultima.gordura}%` : "—"} />
            <Stat label="Músculo" value={ultima.musculo != null ? `${ultima.musculo} kg` : "—"} />
          </div>

          <ChartCard title="Peso (kg)" dataKey="peso" data={chartData} color="#B6FF3C" />
          {pesagens.some((p) => p.gordura != null) && (
            <ChartCard title="Gordura (%)" dataKey="gordura" data={chartData} color="#f59e0b" />
          )}
          {pesagens.some((p) => p.musculo != null) && (
            <ChartCard title="Músculo (kg)" dataKey="musculo" data={chartData} color="#60a5fa" />
          )}

          <section>
            <h2 className="text-sm uppercase tracking-wider text-muted-foreground mb-2">Histórico</h2>
            <ul className="space-y-2">
              {[...pesagens].reverse().slice(0, 10).map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
                  <div>
                    <div className="text-xs text-muted-foreground">{p.data}</div>
                    <div className="font-mono text-lg">{p.peso} kg</div>
                  </div>
                  <div className="text-right text-xs text-muted-foreground space-y-0.5">
                    {p.gordura != null && <div>Gordura: <span className="text-foreground">{p.gordura}%</span></div>}
                    {p.musculo != null && <div>Músculo: <span className="text-foreground">{p.musculo} kg</span></div>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-2xl font-display font-bold mt-1">{value}</div>
      {sub && <div className="mt-1">{sub}</div>}
    </div>
  );
}

function DeltaBadge({ value, unit, desejaPerder }: { value: number; unit: string; desejaPerder?: boolean }) {
  if (value === 0) return <span className="text-xs text-muted-foreground inline-flex items-center gap-1"><Minus className="h-3 w-3" />estável</span>;
  const isDown = value < 0;
  const good = desejaPerder ? isDown : !isDown;
  return (
    <span className={`text-xs inline-flex items-center gap-1 ${good ? "text-primary" : "text-orange-400"}`}>
      {isDown ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
      {value > 0 ? "+" : ""}{value} {unit}
    </span>
  );
}

function ChartCard({ title, dataKey, data, color }: { title: string; dataKey: string; data: Array<Record<string, unknown>>; color: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">{title}</div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.30 0 0)" />
            <XAxis dataKey="data" tick={{ fontSize: 10 }} stroke="oklch(0.68 0 0)" />
            <YAxis tick={{ fontSize: 10 }} stroke="oklch(0.68 0 0)" domain={["auto", "auto"]} />
            <Tooltip contentStyle={{ background: "oklch(0.21 0 0)", border: "1px solid oklch(0.30 0 0)", borderRadius: 8, fontSize: 12 }} />
            <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function NovaPesagemDialog({ userId, onSaved }: { userId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const hoje = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState<Record<string, string>>({ data: hoje });
  const [salvando, setSalvando] = useState(false);

  const reset = () => setF({ data: hoje });

  const save = async () => {
    if (!f.peso) { toast.error("Informe o peso."); return; }
    setSalvando(true);
    const { error } = await supabase.from("pesagens").insert({
      user_id: userId, data: f.data || hoje, peso: +f.peso,
      gordura: f.gordura ? +f.gordura : null,
      musculo: f.musculo ? +f.musculo : null,
      agua: f.agua ? +f.agua : null,
      visceral: f.visceral ? +f.visceral : null,
      cintura: f.cintura ? +f.cintura : null,
      tmb: f.tmb ? +f.tmb : null,
      idade_metabolica: f.idade_metabolica ? +f.idade_metabolica : null,
    });
    setSalvando(false);
    if (error) toast.error(error.message);
    else { toast.success("Pesagem registrada"); reset(); setOpen(false); onSaved(); }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm" className="font-semibold"><Plus className="h-4 w-4 mr-1" />Nova pesagem</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Nova pesagem</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Data</Label><Input type="date" value={f.data ?? hoje} onChange={(e) => setF((s) => ({ ...s, data: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Peso (kg) *</Label><Input type="number" step="0.1" value={f.peso ?? ""} onChange={(e) => setF((s) => ({ ...s, peso: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Gordura (%)</Label><Input type="number" step="0.1" value={f.gordura ?? ""} onChange={(e) => setF((s) => ({ ...s, gordura: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Músculo (kg)</Label><Input type="number" step="0.1" value={f.musculo ?? ""} onChange={(e) => setF((s) => ({ ...s, musculo: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Água (%)</Label><Input type="number" step="0.1" value={f.agua ?? ""} onChange={(e) => setF((s) => ({ ...s, agua: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Visceral</Label><Input type="number" step="0.1" value={f.visceral ?? ""} onChange={(e) => setF((s) => ({ ...s, visceral: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Cintura (cm)</Label><Input type="number" step="0.1" value={f.cintura ?? ""} onChange={(e) => setF((s) => ({ ...s, cintura: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>TMB (kcal)</Label><Input type="number" value={f.tmb ?? ""} onChange={(e) => setF((s) => ({ ...s, tmb: e.target.value }))} /></div>
            <div className="space-y-1.5 col-span-2"><Label>Idade metabólica</Label><Input type="number" value={f.idade_metabolica ?? ""} onChange={(e) => setF((s) => ({ ...s, idade_metabolica: e.target.value }))} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={save} disabled={salvando} className="font-semibold">{salvando ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
