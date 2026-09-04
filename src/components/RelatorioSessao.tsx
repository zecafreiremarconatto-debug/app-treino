import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronLeft, Timer, Flame, Activity, Dumbbell, CalendarDays, Pencil, Check, X } from "lucide-react";
import { formatarDuracaoCurta } from "@/lib/treino-metrics";

type Sessao = {
  id: number;
  data: string;
  nome: string | null;
  treino_id: string | null;
  treino_posicao: number | null;
  iniciado_em: string | null;
  finalizado_em: string | null;
  duracao_segundos: number | null;
  calorias_estimadas: number | null;
  tempo_aerobico_seg: number | null;
  tempo_anaerobico_seg: number | null;
  descanso_medio_seg: number | null;
};

type Serie = {
  id: string;
  sessao_id: number;
  exercicio_nome: string;
  exercicio_ordem: number | null;
  serie_num: number;
  carga: number | null;
  carga_total: number | null;
  carga_unidade: string | null;
  variacao: string | null;
  reps: number | null;
  feito: boolean;
  feito_em: string | null;
};

type Draft = Record<string, { carga: string; reps: string; feito: boolean }>;

export function RelatorioSessao({ sessaoId, userId }: { sessaoId: string; userId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const sid = Number(sessaoId);
  const [editando, setEditando] = useState(false);
  const [draft, setDraft] = useState<Draft>({});
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);


  const { data: sessao, isLoading } = useQuery({
    queryKey: ["relatorio-sessao", sid, userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("sessoes")
        .select("*")
        .eq("id", sid)
        .eq("user_id", userId)
        .maybeSingle();
      return data as Sessao | null;
    },
  });

  const { data: series = [] } = useQuery({
    queryKey: ["relatorio-sessao-series", sid, userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("sessao_series")
        .select("*")
        .eq("sessao_id", sid)
        .eq("user_id", userId)
        .order("exercicio_ordem")
        .order("serie_num");
      return (data ?? []) as Serie[];
    },
  });

  // Sessão anterior do mesmo treino p/ comparativo
  const { data: anterior } = useQuery({
    queryKey: ["relatorio-sessao-anterior", sid, sessao?.treino_id, userId],
    enabled: !!sessao?.treino_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("sessoes")
        .select("id, duracao_segundos, calorias_estimadas")
        .eq("user_id", userId)
        .eq("treino_id", sessao!.treino_id as string)
        .lt("id", sid)
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!data) return null;
      const { data: ss } = await supabase
        .from("sessao_series")
        .select("carga, carga_total, reps, feito")
        .eq("sessao_id", data.id);
      const volume = (ss ?? [])
        .filter((s) => s.feito && (s.carga_total ?? s.carga) != null && s.reps != null)
        .reduce((a, s) => a + ((s.carga_total ?? s.carga) ?? 0) * (s.reps ?? 0), 0);
      return { ...data, volume };
    },
  });

  const stats = useMemo(() => {
    // Volume usa a carga TOTAL equivalente (halteres = 2x o peso por lado)
    const cargaEq = (s: Serie) => s.carga_total ?? s.carga;
    const feitas = series.filter((s) => s.feito);
    const seriesValidas = feitas.filter((s) => cargaEq(s) != null && s.reps != null);
    const volume = seriesValidas.reduce((a, s) => a + (cargaEq(s) ?? 0) * (s.reps ?? 0), 0);
    const repsTotais = seriesValidas.reduce((a, s) => a + (s.reps ?? 0), 0);

    const porEx = new Map<string, Serie[]>();
    feitas.forEach((s) => {
      const arr = porEx.get(s.exercicio_nome) ?? [];
      arr.push(s);
      porEx.set(s.exercicio_nome, arr);
    });
    const exercicios = Array.from(porEx.entries()).map(([nome, arr]) => {
      const ordem = arr[0].exercicio_ordem ?? 0;
      const melhorCarga = arr.reduce((m, s) => Math.max(m, s.carga ?? 0), 0);
      const variacoes = Array.from(new Set(arr.map((s) => (s.variacao ?? "").trim()).filter(Boolean)));
      const porLado = arr.some((s) => s.carga_unidade === "por_lado");
      const vol = arr
        .filter((s) => cargaEq(s) != null && s.reps != null)
        .reduce((a, s) => a + (cargaEq(s) ?? 0) * (s.reps ?? 0), 0);
      const comTimestamp = arr.filter((s) => s.feito_em).sort((a, b) => a.feito_em!.localeCompare(b.feito_em!));
      let tempoAtivo = 0;
      let descansoMedio: number | null = null;
      if (comTimestamp.length >= 2) {
        tempoAtivo = Math.round(
          (new Date(comTimestamp[comTimestamp.length - 1].feito_em!).getTime() -
            new Date(comTimestamp[0].feito_em!).getTime()) / 1000,
        );
        const gaps: number[] = [];
        for (let i = 1; i < comTimestamp.length; i++) {
          const dt = (new Date(comTimestamp[i].feito_em!).getTime() - new Date(comTimestamp[i - 1].feito_em!).getTime()) / 1000;
          if (dt > 0) gaps.push(dt);
        }
        if (gaps.length > 0) descansoMedio = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length);
      }
      return { nome, ordem, nSeries: arr.length, melhorCarga, porLado, variacoes, volume: vol, tempoAtivo, descansoMedio };
    }).sort((a, b) => a.ordem - b.ordem);

    return { nSeries: feitas.length, volume: Math.round(volume), repsTotais, exercicios };
  }, [series]);

  const abrirEdicao = () => {
    const d: Draft = {};
    series.forEach((s) => {
      d[s.id] = {
        carga: s.carga != null ? String(s.carga) : "",
        reps: s.reps != null ? String(s.reps) : "",
        feito: s.feito,
      };
    });
    setDraft(d);
    setEditando(true);
  };

  const salvarEdicao = async () => {
    setSalvandoEdicao(true);
    const alteradas = series.filter((s) => {
      const d = draft[s.id];
      if (!d) return false;
      const carga = d.carga ? Number(d.carga.replace(",", ".")) : null;
      const reps = d.reps ? parseInt(d.reps) : null;
      return carga !== s.carga || reps !== s.reps || d.feito !== s.feito;
    });
    for (const s of alteradas) {
      const d = draft[s.id];
      const carga = d.carga ? Number(d.carga.replace(",", ".")) : null;
      const reps = d.reps ? parseInt(d.reps) : null;
      const cargaOk = carga != null && Number.isFinite(carga) ? carga : null;
      const { error } = await supabase
        .from("sessao_series")
        .update({
          carga: cargaOk,
          carga_total: cargaOk == null ? null : (s.carga_unidade === "por_lado" ? cargaOk * 2 : cargaOk),
          reps: reps != null && Number.isFinite(reps) ? reps : null,
          feito: d.feito,
          feito_em: d.feito ? (s.feito_em ?? new Date().toISOString()) : null,
        })
        .eq("id", s.id);
      if (error) {
        setSalvandoEdicao(false);
        toast.error(error.message);
        return;
      }
    }
    setSalvandoEdicao(false);
    setEditando(false);
    await queryClient.invalidateQueries({ queryKey: ["relatorio-sessao-series", sid, userId] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    toast.success(alteradas.length > 0 ? "Treino atualizado" : "Nada para alterar");
  };

  const porExercicioEdit = useMemo(() => {
    const map = new Map<string, Serie[]>();
    series.forEach((s) => {
      const arr = map.get(s.exercicio_nome) ?? [];
      arr.push(s);
      map.set(s.exercicio_nome, arr);
    });
    return Array.from(map.entries());
  }, [series]);

  if (isLoading || !sessao) {
    return <p className="text-sm text-muted-foreground">Carregando relatório…</p>;
  }

  const deltaVolume = anterior ? stats.volume - (anterior.volume ?? 0) : null;
  const deltaDuracao = anterior && sessao.duracao_segundos != null && anterior.duracao_segundos != null
    ? sessao.duracao_segundos - anterior.duracao_segundos : null;
  const deltaCal = anterior && sessao.calorias_estimadas != null && anterior.calorias_estimadas != null
    ? sessao.calorias_estimadas - anterior.calorias_estimadas : null;

  return (
    <div className="space-y-5 pb-2">
      <header className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/treino", search: {} })}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Relatório</div>
          <h1 className="text-2xl font-display font-bold truncate">{sessao.nome ?? "Treino"}</h1>
          <p className="text-xs text-muted-foreground">{sessao.data}</p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <Kpi icon={Timer} label="Duração" value={formatarDuracaoCurta(sessao.duracao_segundos ?? 0)} />
        <Kpi icon={Flame} label="Calorias" value={sessao.calorias_estimadas ? `${sessao.calorias_estimadas} kcal` : "—"} sub="estimado" />
        <Kpi icon={Activity} label="Aeróbico" value={formatarDuracaoCurta(sessao.tempo_aerobico_seg ?? 0)} />
        <Kpi icon={Dumbbell} label="Anaeróbico" value={formatarDuracaoCurta(sessao.tempo_anaerobico_seg ?? 0)} />
        <Kpi label="Séries" value={String(stats.nSeries)} />
        <Kpi label="Volume" value={`${stats.volume.toLocaleString("pt-BR")} kg`} />
        <Kpi label="Reps totais" value={String(stats.repsTotais)} />
        <Kpi label="Descanso médio" value={formatarDuracaoCurta(sessao.descanso_medio_seg ?? 0)} />
      </div>

      {anterior && (deltaVolume !== null || deltaDuracao !== null || deltaCal !== null) && (
        <div className="rounded-xl border border-border bg-card p-3 text-xs space-y-1">
          <div className="uppercase tracking-wider text-muted-foreground">vs. sessão anterior</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {deltaVolume !== null && <Diff label="Volume" value={deltaVolume} unit="kg" />}
            {deltaDuracao !== null && <Diff label="Duração" value={Math.round(deltaDuracao / 60)} unit="min" />}
            {deltaCal !== null && <Diff label="Calorias" value={deltaCal} unit="kcal" />}
          </div>
        </div>
      )}

      <section>
        <div className="flex items-center justify-between mb-2 gap-2">
          <h2 className="text-sm uppercase tracking-wider text-muted-foreground">Por exercício</h2>
          {editando ? (
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditando(false)} disabled={salvandoEdicao}>
                <X className="h-4 w-4 mr-1" /> Cancelar
              </Button>
              <Button size="sm" onClick={salvarEdicao} disabled={salvandoEdicao}>
                <Check className="h-4 w-4 mr-1" /> {salvandoEdicao ? "Salvando…" : "Salvar"}
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="secondary" onClick={abrirEdicao}>
              <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
            </Button>
          )}
        </div>

        {editando ? (
          <ul className="space-y-3">
            {porExercicioEdit.map(([nome, arr]) => (
              <li key={nome} className="rounded-xl border border-border bg-card px-3 py-3">
                <div className="font-semibold truncate mb-2">{nome}</div>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 text-[10px] uppercase tracking-wider text-muted-foreground px-1">
                  <span>#</span><span>Carga</span><span>Reps</span>
                </div>
                <div className="space-y-2 mt-1">
                  {arr.map((s) => {
                    const d = draft[s.id] ?? { carga: "", reps: "", feito: false };
                    return (
                      <div key={s.id} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, [s.id]: { ...d, feito: !d.feito } }))}
                          className={`h-9 w-8 rounded-md border flex items-center justify-center text-xs font-mono ${d.feito ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground"}`}
                          aria-label={`Série ${s.serie_num} feita`}
                        >
                          {d.feito ? <Check className="h-4 w-4" /> : s.serie_num}
                        </button>
                        <Input
                          inputMode="decimal"
                          placeholder="kg"
                          value={d.carga}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.id]: { ...d, carga: e.target.value } }))}
                          className="h-9 min-w-0"
                        />
                        <Input
                          inputMode="numeric"
                          placeholder="reps"
                          value={d.reps}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.id]: { ...d, reps: e.target.value } }))}
                          className="h-9 min-w-0"
                        />
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="space-y-2">
            {stats.exercicios.map((e) => (
              <li key={e.nome} className="rounded-xl border border-border bg-card px-4 py-3">
                <div className="font-semibold truncate">{e.nome}</div>
                {e.variacoes.length > 0 && (
                  <div className="text-[11px] text-primary truncate">{e.variacoes.join(" · ")}</div>
                )}
                <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  <span>{e.nSeries} séries · melhor {e.melhorCarga} kg{e.porLado ? "/lado" : ""}</span>
                  <span className="text-right">{e.volume.toLocaleString("pt-BR")} kg vol</span>
                  {e.tempoAtivo > 0 && <span>Tempo ativo: {formatarDuracaoCurta(e.tempoAtivo)}</span>}
                  {e.descansoMedio != null && <span className="text-right">Descanso: {formatarDuracaoCurta(e.descansoMedio)}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button variant="secondary" onClick={() => navigate({ to: "/treino", search: {} })}>
          <ChevronLeft className="h-4 w-4 mr-1" /> Treinos
        </Button>
        <Button onClick={() => navigate({ to: "/treino", search: { dia: sessao.data } })}>
          <CalendarDays className="h-4 w-4 mr-1" /> Relatório do dia
        </Button>
      </div>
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

function Diff({ label, value, unit }: { label: string; value: number; unit: string }) {
  if (value === 0) return <span>{label}: <span className="text-muted-foreground">estável</span></span>;
  const sign = value > 0 ? "+" : "";
  return (
    <span>
      {label}: <span className={value > 0 ? "text-primary" : "text-orange-400"}>{sign}{value} {unit}</span>
    </span>
  );
}
