import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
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
  PieChart, Pie, Cell,
} from "recharts";
import { useMemo } from "react";
import { formatarDuracaoCurta } from "@/lib/treino-metrics";

export const Route = createFileRoute("/dashboard")({
  validateSearch: (s: Record<string, unknown>) => ({ as: typeof s.as === "string" ? s.as : undefined }),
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
  const { effectiveUserId } = useEffectiveUserId();
  const userId = effectiveUserId;

  return (
    <div className="space-y-5 pb-8">
      <ViewingAsBanner />
      <header>
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Acompanhe sua evolução.</p>
      </header>

      <Tabs defaultValue="treinos" className="space-y-5">
        <TabsList className="grid w-full grid-cols-2 h-12 p-1 rounded-xl">
          <TabsTrigger value="treinos" className="gap-2 h-full rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Dumbbell className="h-4 w-4" /> Treinos
          </TabsTrigger>
          <TabsTrigger value="dados" className="gap-2 h-full rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Activity className="h-4 w-4" /> Dados
          </TabsTrigger>
        </TabsList>

        <TabsContent value="treinos" className="space-y-5 mt-0">
          <TreinosTab userId={userId} />
        </TabsContent>

        <TabsContent value="dados" className="space-y-5 mt-0">
          <DadosTab userId={userId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DadosTab({ userId }: { userId: string }) {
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
    <div className="space-y-5">
      <div className="flex justify-end">
        <NovaPesagemDialog userId={userId} onSaved={() => qc.invalidateQueries({ queryKey: ["pesagens", userId] })} />
      </div>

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

type Sessao = {
  id: number; data: string; nome: string | null; treino_posicao: number | null;
  duracao_segundos: number | null;
  calorias_estimadas: number | null;
  tempo_aerobico_seg: number | null;
  tempo_anaerobico_seg: number | null;
  descanso_medio_seg: number | null;
};
type Serie = {
  sessao_id: number; exercicio_nome: string; carga: number | null;
  reps: number | null; feito: boolean; serie_num: number;
};

function TreinosTab({ userId }: { userId: string }) {
  const { data: sessoes = [] } = useQuery({
    queryKey: ["sessoes-dash", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sessoes")
        .select("id, data, nome, treino_posicao, duracao_segundos, calorias_estimadas, tempo_aerobico_seg, tempo_anaerobico_seg, descanso_medio_seg")
        .eq("user_id", userId).order("data", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as Sessao[];
    },
  });

  const { data: series = [] } = useQuery({
    queryKey: ["series-dash", userId, sessoes.map((s) => s.id).join(",")],
    enabled: sessoes.length > 0,
    queryFn: async () => {
      const ids = sessoes.map((s) => s.id);
      const { data, error } = await supabase
        .from("sessao_series")
        .select("sessao_id, exercicio_nome, carga, carga_total, reps, feito, serie_num")
        .eq("user_id", userId).in("sessao_id", ids);
      if (error) throw error;
      // `carga` é normalizada para a carga TOTAL equivalente (halteres = 2x/lado)
      return (data ?? []).map((s) => ({
        ...s,
        carga: (s.carga_total ?? s.carga) as number | null,
      })) as Serie[];
    },
  });

  const stats = useMemo(() => {
    const hoje = new Date();
    const dias = (n: number) => {
      const d = new Date(hoje); d.setDate(d.getDate() - n);
      return d.toISOString().slice(0, 10);
    };
    const d7 = dias(7), d14 = dias(14), d30 = dias(30);
    const seriesFeitas = series.filter((s) => s.feito && s.carga != null && s.reps != null);
    const seriesPorSessao = new Map<number, Serie[]>();
    seriesFeitas.forEach((s) => {
      const arr = seriesPorSessao.get(s.sessao_id) ?? [];
      arr.push(s); seriesPorSessao.set(s.sessao_id, arr);
    });
    const todasSeriesPorSessao = new Map<number, Serie[]>();
    series.filter((s) => s.feito).forEach((s) => {
      const arr = todasSeriesPorSessao.get(s.sessao_id) ?? [];
      arr.push(s); todasSeriesPorSessao.set(s.sessao_id, arr);
    });
    const totalSeriesPorSessao = new Map<number, number>();
    series.forEach((s) => {
      totalSeriesPorSessao.set(s.sessao_id, (totalSeriesPorSessao.get(s.sessao_id) ?? 0) + 1);
    });

    const sess7 = sessoes.filter((s) => s.data >= d7).length;
    const sess14_7 = sessoes.filter((s) => s.data >= d14 && s.data < d7).length;
    const sess30 = sessoes.filter((s) => s.data >= d30).length;

    const volSemana = sessoes
      .filter((s) => s.data >= d7)
      .reduce((acc, s) => acc + (seriesPorSessao.get(s.id) ?? [])
        .reduce((a, x) => a + (x.carga ?? 0) * (x.reps ?? 0), 0), 0);

    const sess7arr = sessoes.filter((s) => s.data >= d7);
    const tempo7 = sess7arr.reduce((a, s) => a + (s.duracao_segundos ?? 0), 0);
    const aerobico7 = sess7arr.reduce((a, s) => a + (s.tempo_aerobico_seg ?? 0), 0);
    const anaerobico7 = sess7arr.reduce((a, s) => a + (s.tempo_anaerobico_seg ?? 0), 0);
    const cal7 = sess7arr.reduce((a, s) => a + (s.calorias_estimadas ?? 0), 0);

    const sess30arr = sessoes.filter((s) => s.data >= d30);
    const comDur = sess30arr.filter((s) => s.duracao_segundos != null);
    const duracaoMedia = comDur.length > 0
      ? Math.round(comDur.reduce((a, s) => a + (s.duracao_segundos ?? 0), 0) / comDur.length) : 0;
    const comDesc = sess30arr.filter((s) => s.descanso_medio_seg != null);
    const descansoMedio = comDesc.length > 0
      ? Math.round(comDesc.reduce((a, s) => a + (s.descanso_medio_seg ?? 0), 0) / comDesc.length) : 0;

    const aerobico30 = sess30arr.reduce((a, s) => a + (s.tempo_aerobico_seg ?? 0), 0);
    const anaerobico30 = sess30arr.reduce((a, s) => a + (s.tempo_anaerobico_seg ?? 0), 0);

    return {
      sess7, sess14_7, sess30, volSemana, seriesPorSessao, todasSeriesPorSessao, totalSeriesPorSessao,
      tempo7, aerobico7, anaerobico7, cal7, duracaoMedia, descansoMedio,
      aerobico30, anaerobico30,
    };
  }, [sessoes, series]);

  const [periodo, setPeriodo] = useState<"7d" | "15d" | "30d" | "3m" | "6m" | "1a">("3m");

  const periodoData = useMemo(() => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const fmtDM = (d: Date) =>
      `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    const fmtMA = (d: Date) =>
      `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getFullYear()).slice(2)}`;
    const toStr = (d: Date) => d.toISOString().slice(0, 10);

    const calcRange = (inicio: Date, fim: Date) => {
      const inicioStr = toStr(inicio), fimStr = toStr(fim);
      const sess = sessoes.filter((s) => s.data >= inicioStr && s.data < fimStr);
      const vol = sess.reduce((acc, s) => acc + (stats.seriesPorSessao.get(s.id) ?? [])
        .reduce((a, x) => a + (x.carga ?? 0) * (x.reps ?? 0), 0), 0);
      const cal = sess.reduce((a, s) => a + (s.calorias_estimadas ?? 0), 0);
      return { volume: Math.round(vol), calorias: Math.round(cal) };
    };

    const pts: { label: string; volume: number; calorias: number }[] = [];

    if (periodo === "7d" || periodo === "15d" || periodo === "30d") {
      const n = periodo === "7d" ? 7 : periodo === "15d" ? 15 : 30;
      for (let i = n - 1; i >= 0; i--) {
        const ini = new Date(hoje); ini.setDate(ini.getDate() - i);
        const fim = new Date(ini); fim.setDate(fim.getDate() + 1);
        pts.push({ label: fmtDM(ini), ...calcRange(ini, fim) });
      }
    } else if (periodo === "3m" || periodo === "6m") {
      const n = periodo === "3m" ? 13 : 26;
      const segundaAtual = new Date(hoje);
      segundaAtual.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
      for (let i = n - 1; i >= 0; i--) {
        const ini = new Date(segundaAtual); ini.setDate(ini.getDate() - i * 7);
        const fim = new Date(ini); fim.setDate(fim.getDate() + 7);
        pts.push({ label: fmtDM(ini), ...calcRange(ini, fim) });
      }
    } else {
      for (let i = 11; i >= 0; i--) {
        const ini = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
        const fim = new Date(hoje.getFullYear(), hoje.getMonth() - i + 1, 1);
        pts.push({ label: fmtMA(ini), ...calcRange(ini, fim) });
      }
    }
    return pts;
  }, [sessoes, stats.seriesPorSessao, periodo]);

  const periodoLabel = periodo === "7d" ? "7 dias"
    : periodo === "15d" ? "15 dias"
    : periodo === "30d" ? "30 dias"
    : periodo === "3m" ? "3 meses (semanal)"
    : periodo === "6m" ? "6 meses (semanal)"
    : "1 ano (mensal)";
  const showAllDots = periodo === "7d" || periodo === "15d";

  const evolucaoExercicios = useMemo(() => {
    const porExercicio = new Map<string, Map<number, { carga: number; reps: number }>>();
    series.forEach((s) => {
      if (!s.feito || s.carga == null || s.reps == null) return;
      const ex = porExercicio.get(s.exercicio_nome) ?? new Map();
      const cur = ex.get(s.sessao_id);
      if (!cur || s.carga > cur.carga) ex.set(s.sessao_id, { carga: s.carga, reps: s.reps });
      porExercicio.set(s.exercicio_nome, ex);
    });

    const dataPorSessao = new Map(sessoes.map((s) => [s.id, s.data]));

    const out: {
      nome: string; cargaAtual: number; cargaAnterior: number;
      delta: number; reps: number; dataAtual: string;
    }[] = [];

    porExercicio.forEach((mp, nome) => {
      const entries = [...mp.entries()]
        .map(([sid, v]) => ({ sid, data: dataPorSessao.get(sid) ?? "", ...v }))
        .filter((e) => e.data)
        .sort((a, b) => b.data.localeCompare(a.data));
      if (entries.length < 2) return;
      const atual = entries[0], anterior = entries[1];
      out.push({
        nome, cargaAtual: atual.carga, cargaAnterior: anterior.carga,
        delta: +(atual.carga - anterior.carga).toFixed(1),
        reps: atual.reps, dataAtual: atual.data,
      });
    });

    return out.sort((a, b) => b.delta - a.delta);
  }, [series, sessoes]);

  const historicoPorDia = useMemo(() => {
    const grupos = new Map<string, Sessao[]>();
    sessoes.slice(0, 50).forEach((s) => {
      const arr = grupos.get(s.data) ?? [];
      arr.push(s);
      grupos.set(s.data, arr);
    });
    return Array.from(grupos.entries()).map(([data, sess]) => {
      const duracao = sess.reduce((a, s) => a + (s.duracao_segundos ?? 0), 0);
      const calorias = sess.reduce((a, s) => a + (s.calorias_estimadas ?? 0), 0);
      const volume = sess.reduce((acc, s) => acc + (stats.seriesPorSessao.get(s.id) ?? [])
        .reduce((a, x) => a + (x.carga ?? 0) * (x.reps ?? 0), 0), 0);
      return {
        data,
        sessoes: sess.map((s) => {
          const feitas = (stats.todasSeriesPorSessao.get(s.id) ?? []).length;
          const total = stats.totalSeriesPorSessao.get(s.id) ?? 0;
          const pct = total > 0 ? Math.round((feitas / total) * 100) : 0;
          return {
            ...s,
            nSeries: feitas,
            totalSeries: total,
            pct,
            volume: Math.round((stats.seriesPorSessao.get(s.id) ?? [])
              .reduce((a, x) => a + (x.carga ?? 0) * (x.reps ?? 0), 0)),
          };
        }),
        duracao, calorias, volume: Math.round(volume),
      };
    }).slice(0, 14);
  }, [sessoes, stats.seriesPorSessao, stats.todasSeriesPorSessao, stats.totalSeriesPorSessao]);

  if (sessoes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        Nenhuma sessão de treino registrada ainda. Vá em <span className="text-foreground font-semibold">Meu Treino</span> para começar.
      </div>
    );
  }

  const deltaSemanas = stats.sess7 - stats.sess14_7;
  const donutData = [
    { name: "Aeróbico", value: stats.aerobico30 },
    { name: "Anaeróbico", value: stats.anaerobico30 },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-5">
      <SemanaStrip datas={sessoes.map((x) => x.data)} />
      <div className="grid grid-cols-2 gap-3">
        <Stat destaque label="Sessões / 7 dias" value={String(stats.sess7)}
          sub={<DeltaBadge value={deltaSemanas} unit="" desejaPerder={false} />} />
        <Stat label="Tempo / 7 dias" value={formatarDuracaoCurta(stats.tempo7)} />
        <Stat label="Aeróbico / 7 dias" value={formatarDuracaoCurta(stats.aerobico7)} />
        <Stat label="Anaeróbico / 7 dias" value={formatarDuracaoCurta(stats.anaerobico7)} />
        <Stat destaque label="Volume / 7 dias" value={`${Math.round(stats.volSemana).toLocaleString("pt-BR")} kg`} />
        <Stat label="Calorias / 7 dias" value={stats.cal7 > 0 ? `${stats.cal7.toLocaleString("pt-BR")} kcal` : "—"} sub={<span className="text-[10px] text-muted-foreground">estimativa</span>} />
        <Stat label="Duração média (30d)" value={formatarDuracaoCurta(stats.duracaoMedia)} />
        <Stat label="Descanso médio (30d)" value={formatarDuracaoCurta(stats.descansoMedio)} />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-1">Período:</span>
          {(["7d", "15d", "30d", "3m", "6m", "1a"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriodo(p)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                periodo === p
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {p === "1a" ? "1 ano" : p === "3m" ? "3 meses" : p === "6m" ? "6 meses" : p}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Volume (kg) · {periodoLabel}</div>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={periodoData} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.30 0 0)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="oklch(0.68 0 0)" interval="preserveStartEnd" minTickGap={12} />
                  <YAxis tick={{ fontSize: 10 }} stroke="oklch(0.68 0 0)" />
                  <Tooltip contentStyle={{ background: "oklch(0.21 0 0)", border: "1px solid oklch(0.30 0 0)", borderRadius: 8, fontSize: 12 }} />
                  <Line type="monotone" dataKey="volume" stroke="#B6FF3C" strokeWidth={2} dot={showAllDots ? { r: 3 } : false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Calorias · {periodoLabel}</div>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={periodoData} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.30 0 0)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="oklch(0.68 0 0)" interval="preserveStartEnd" minTickGap={12} />
                  <YAxis tick={{ fontSize: 10 }} stroke="oklch(0.68 0 0)" />
                  <Tooltip contentStyle={{ background: "oklch(0.21 0 0)", border: "1px solid oklch(0.30 0 0)", borderRadius: 8, fontSize: 12 }} />
                  <Line type="monotone" dataKey="calorias" stroke="#f59e0b" strokeWidth={2} dot={showAllDots ? { r: 3 } : false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {donutData.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Aeróbico vs Anaeróbico (30 dias)</div>
          <div className="h-44 flex items-center">
            <div className="h-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
                    {donutData.map((d, i) => (
                      <Cell key={d.name} fill={i === 0 ? "#60a5fa" : "#B6FF3C"} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "oklch(0.21 0 0)", border: "1px solid oklch(0.30 0 0)", borderRadius: 8, fontSize: 12 }}
                    formatter={(v: number) => formatarDuracaoCurta(v)}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="text-xs space-y-2 pr-4">
              {donutData.map((d, i) => (
                <li key={d.name} className="flex items-center gap-2">
                  <span className="inline-block h-3 w-3 rounded" style={{ background: i === 0 ? "#60a5fa" : "#B6FF3C" }} />
                  <span className="text-muted-foreground">{d.name}:</span>
                  <span className="font-mono">{formatarDuracaoCurta(d.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <section>
        <h2 className="text-sm uppercase tracking-wider text-muted-foreground mb-2">Evolução por exercício</h2>
        {evolucaoExercicios.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground text-center">
            Faça pelo menos 2 sessões do mesmo exercício para ver a evolução.
          </div>
        ) : (
          <ul className="space-y-2">
            {evolucaoExercicios.map((e) => (
              <li key={e.nome} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 gap-3">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{e.nome}</div>
                  <div className="text-xs text-muted-foreground">
                    {e.cargaAnterior} kg → <span className="text-foreground font-mono">{e.cargaAtual} kg</span> × {e.reps}
                  </div>
                </div>
                <div className="shrink-0">
                  <DeltaBadge value={e.delta} unit="kg" desejaPerder={false} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm uppercase tracking-wider text-muted-foreground mb-2">Últimas atividades</h2>
        <ul className="space-y-3">
          {historicoPorDia.map((dia) => (
            <li key={dia.data} className="rounded-xl border border-border bg-card overflow-hidden">
              <Link
                to="/treino"
                search={{ dia: dia.data }}
                className="flex items-center justify-between px-4 py-2.5 bg-muted/30 hover:bg-muted/60 transition-colors border-b border-border"
              >
                <div className="text-xs">
                  <div className="font-semibold text-foreground">{dia.data}</div>
                  <div className="text-muted-foreground">
                    {dia.sessoes.length} {dia.sessoes.length === 1 ? "sessão" : "sessões"}
                    {dia.duracao > 0 ? ` · ${formatarDuracaoCurta(dia.duracao)}` : ""}
                    {dia.calorias > 0 ? ` · ${dia.calorias} kcal` : ""}
                  </div>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-primary font-semibold">Relatório do dia →</span>
              </Link>
              <ul className="divide-y divide-border">
                {dia.sessoes.map((s) => (
                  <li key={s.id}>
                    <Link
                      to="/treino"
                      search={{ sessao: String(s.id) }}
                      className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/40 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate text-sm">{s.nome ?? "Treino"}</div>
                        <div className="text-xs text-muted-foreground">
                          {s.nSeries}/{s.totalSeries} séries
                          {s.duracao_segundos ? ` · ${formatarDuracaoCurta(s.duracao_segundos)}` : ""}
                          {s.calorias_estimadas ? ` · ${s.calorias_estimadas} kcal` : ""}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full ${s.pct >= 100 ? "bg-primary" : s.pct >= 50 ? "bg-amber-500" : "bg-destructive"}`}
                              style={{ width: `${Math.min(100, s.pct)}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-muted-foreground tabular-nums shrink-0">{s.pct}%</span>
                        </div>
                      </div>
                      {s.volume > 0 && (
                        <div className="text-xs text-muted-foreground shrink-0 font-mono ml-2">{s.volume.toLocaleString("pt-BR")} kg</div>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}



function Stat({ label, value, sub, destaque }: { label: string; value: string; sub?: React.ReactNode; destaque?: boolean }) {
  return (
    <div className={`surface-sport rounded-2xl border p-4 ${destaque ? "border-primary/50 ring-accent-glow" : ""}`}>
      <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-stat mt-1 text-4xl leading-none ${destaque ? "text-primary" : ""}`}>{value}</div>
      {sub && <div className="mt-1.5">{sub}</div>}
    </div>
  );
}

function SemanaStrip({ datas }: { datas: string[] }) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const seg = new Date(hoje); seg.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(seg); d.setDate(seg.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { iso, l: ["S", "T", "Q", "Q", "S", "S", "D"][i], hoje: d.getTime() === hoje.getTime(), futuro: d > hoje };
  });
  const feitos = dias.filter((d) => datas.includes(d.iso)).length;
  return (
    <div className="surface-sport rounded-3xl border border-primary/40 p-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Esta semana</p>
          <p className="text-stat text-5xl leading-none">{feitos}<span className="text-2xl text-muted-foreground"> / 7 dias</span></p>
        </div>
        <p className="max-w-[9rem] text-right text-xs text-muted-foreground">
          {feitos >= 4 ? "Semana forte. Continue assim!" : feitos > 0 ? "Bom começo. Mais um treino?" : "Bora começar a semana?"}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {dias.map((d, i) => {
          const ok = datas.includes(d.iso);
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className={`flex h-10 w-full items-center justify-center rounded-xl text-sm font-bold ${ok ? "bg-primary text-primary-foreground shadow-[0_0_14px_-3px_var(--primary)]" : d.hoje ? "border border-primary/60" : d.futuro ? "bg-muted/40 text-muted-foreground/50" : "bg-muted text-muted-foreground"}`}>
                {ok ? "✓" : ""}
              </div>
              <span className={`text-[10px] font-bold ${d.hoje ? "text-primary" : "text-muted-foreground"}`}>{d.l}</span>
            </div>
          );
        })}
      </div>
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
