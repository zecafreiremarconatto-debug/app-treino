import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Timer, Flame, Activity, Dumbbell, Clock } from "lucide-react";
import { formatarDuracaoCurta } from "@/lib/treino-metrics";

type Sessao = {
  id: number;
  data: string;
  nome: string | null;
  iniciado_em: string | null;
  duracao_segundos: number | null;
  calorias_estimadas: number | null;
  tempo_aerobico_seg: number | null;
  tempo_anaerobico_seg: number | null;
  descanso_medio_seg: number | null;
};

type Serie = {
  sessao_id: number;
  carga: number | null;
  reps: number | null;
  feito: boolean;
};

export function RelatorioDia({ dia, userId }: { dia: string; userId: string }) {
  const navigate = useNavigate();

  const { data: sessoes = [], isLoading } = useQuery({
    queryKey: ["relatorio-dia", dia, userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("sessoes")
        .select("id, data, nome, iniciado_em, duracao_segundos, calorias_estimadas, tempo_aerobico_seg, tempo_anaerobico_seg, descanso_medio_seg")
        .eq("user_id", userId)
        .eq("data", dia)
        .order("iniciado_em", { ascending: true, nullsFirst: true });
      return (data ?? []) as Sessao[];
    },
  });

  const { data: series = [] } = useQuery({
    queryKey: ["relatorio-dia-series", dia, userId, sessoes.map((s) => s.id).join(",")],
    enabled: sessoes.length > 0,
    queryFn: async () => {
      const ids = sessoes.map((s) => s.id);
      const { data } = await supabase
        .from("sessao_series")
        .select("sessao_id, carga, carga_total, reps, feito")
        .eq("user_id", userId)
        .in("sessao_id", ids);
      // carga normalizada para a carga TOTAL equivalente (halteres = 2x/lado)
      return (data ?? []).map((s) => ({ ...s, carga: (s.carga_total ?? s.carga) as number | null })) as Serie[];
    },
  });

  const totais = useMemo(() => {
    const seriesValidas = series.filter((s) => s.feito && s.carga != null && s.reps != null);
    const volume = Math.round(seriesValidas.reduce((a, s) => a + (s.carga ?? 0) * (s.reps ?? 0), 0));
    const duracao = sessoes.reduce((a, s) => a + (s.duracao_segundos ?? 0), 0);
    const aerobico = sessoes.reduce((a, s) => a + (s.tempo_aerobico_seg ?? 0), 0);
    const anaerobico = sessoes.reduce((a, s) => a + (s.tempo_anaerobico_seg ?? 0), 0);
    const calorias = sessoes.reduce((a, s) => a + (s.calorias_estimadas ?? 0), 0);
    const nSeries = series.filter((s) => s.feito).length;
    // Descanso médio ponderado por nº de séries por sessão
    const seriesPorSessao = new Map<number, number>();
    series.filter((s) => s.feito).forEach((s) => seriesPorSessao.set(s.sessao_id, (seriesPorSessao.get(s.sessao_id) ?? 0) + 1));
    let totalPeso = 0;
    let somaPonderada = 0;
    sessoes.forEach((s) => {
      if (s.descanso_medio_seg != null) {
        const w = seriesPorSessao.get(s.id) ?? 1;
        totalPeso += w;
        somaPonderada += s.descanso_medio_seg * w;
      }
    });
    const descansoMedio = totalPeso > 0 ? Math.round(somaPonderada / totalPeso) : 0;
    return { volume, duracao, aerobico, anaerobico, calorias, nSeries, descansoMedio };
  }, [sessoes, series]);

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando relatório do dia…</p>;

  const dataFmt = (() => {
    const [y, m, d] = dia.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  })();

  return (
    <div className="space-y-5 pb-2">
      <header className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/treino", search: {} })}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Relatório do dia</div>
          <h1 className="text-2xl font-display font-bold capitalize truncate">{dataFmt}</h1>
          <p className="text-xs text-muted-foreground">
            {sessoes.length === 0 ? "Nenhuma sessão" : sessoes.length === 1 ? "1 sessão" : `${sessoes.length} sessões hoje`}
          </p>
        </div>
      </header>

      {sessoes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum treino registrado neste dia.
        </div>
      ) : (
        <>
          {sessoes.length > 1 && (
            <div className="rounded-xl border border-primary/40 bg-primary/5 px-3 py-2 text-xs text-primary">
              Você treinou {sessoes.length}x hoje. Métricas abaixo são somadas.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Kpi icon={Timer} label="Duração total" value={formatarDuracaoCurta(totais.duracao)} />
            <Kpi icon={Flame} label="Calorias" value={totais.calorias ? `${totais.calorias} kcal` : "—"} sub="estimado" />
            <Kpi icon={Activity} label="Aeróbico" value={formatarDuracaoCurta(totais.aerobico)} />
            <Kpi icon={Dumbbell} label="Anaeróbico" value={formatarDuracaoCurta(totais.anaerobico)} />
            <Kpi label="Séries totais" value={String(totais.nSeries)} />
            <Kpi label="Volume" value={`${totais.volume.toLocaleString("pt-BR")} kg`} />
            <Kpi label="Descanso médio" value={formatarDuracaoCurta(totais.descansoMedio)} />
            <Kpi label="Sessões" value={String(sessoes.length)} />
          </div>

          <section>
            <h2 className="text-sm uppercase tracking-wider text-muted-foreground mb-2">Sessões do dia</h2>
            <ul className="space-y-2">
              {sessoes.map((s) => {
                const hora = s.iniciado_em
                  ? new Date(s.iniciado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                  : null;
                return (
                  <li key={s.id}>
                    <Link
                      to="/treino"
                      search={{ sessao: String(s.id) }}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:border-primary/60 transition-colors"
                    >
                      <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold truncate">{s.nome ?? "Treino"}</div>
                        <div className="text-xs text-muted-foreground">
                          {hora ?? "—"} · {formatarDuracaoCurta(s.duracao_segundos ?? 0)}
                          {s.calorias_estimadas ? ` · ${s.calorias_estimadas} kcal` : ""}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub }: { icon?: React.ComponentType<{ className?: string }>; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        {Icon && <Icon className="h-3 w-3" />} {label}
      </div>
      <div className="text-xl font-display font-bold mt-1">{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
