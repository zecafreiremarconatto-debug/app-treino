import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ChevronRight, History, Timer, Flame } from "lucide-react";
import { formatarDuracaoCurta } from "@/lib/treino-metrics";

const PERIODOS = [
  { label: "7d", dias: 7 },
  { label: "15d", dias: 15 },
  { label: "30d", dias: 30 },
  { label: "3m", dias: 90 },
  { label: "6m", dias: 180 },
  { label: "1a", dias: 365 },
] as const;

type SessaoRow = {
  id: number;
  nome: string | null;
  data: string;
  duracao_segundos: number | null;
  calorias_estimadas: number | null;
};

export function HistoricoTreinos({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const [dias, setDias] = useState<number>(30);
  const [expandido, setExpandido] = useState(false);

  const desde = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    return d.toISOString().slice(0, 10);
  }, [dias]);

  const { data, isLoading } = useQuery({
    queryKey: ["historico-treinos", userId, desde],
    queryFn: async () => {
      const { data: sessoes } = await supabase
        .from("sessoes")
        .select("id, nome, data, duracao_segundos, calorias_estimadas")
        .eq("user_id", userId)
        .gte("data", desde)
        .not("finalizado_em", "is", null)
        .order("data", { ascending: false })
        .order("criado_em", { ascending: false });
      const lista = (sessoes ?? []) as SessaoRow[];
      if (lista.length === 0) return [];
      const { data: series } = await supabase
        .from("sessao_series")
        .select("sessao_id, carga, carga_total, reps, feito")
        .in("sessao_id", lista.map((s) => s.id));
      const porSessao = new Map<number, { volume: number; feitas: number; total: number }>();
      (series ?? []).forEach((s) => {
        const cur = porSessao.get(s.sessao_id as number) ?? { volume: 0, feitas: 0, total: 0 };
        cur.total += 1;
        if (s.feito) {
          cur.feitas += 1;
          const carga = (s.carga_total as number | null) ?? (s.carga as number | null);
          if (carga != null && s.reps != null) cur.volume += carga * (s.reps as number);
        }
        porSessao.set(s.sessao_id as number, cur);
      });
      return lista.map((s) => {
        const agg = porSessao.get(s.id) ?? { volume: 0, feitas: 0, total: 0 };
        return {
          ...s,
          volume: Math.round(agg.volume),
          pct: agg.total > 0 ? Math.round((agg.feitas / agg.total) * 100) : 0,
        };
      });
    },
  });

  const lista = data ?? [];
  const visiveis = expandido ? lista : lista.slice(0, 5);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm uppercase tracking-wider text-muted-foreground">
          <History className="h-3.5 w-3.5" /> Treinos realizados
        </h2>
        <span className="text-xs text-muted-foreground">{lista.length}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PERIODOS.map((p) => (
          <button
            key={p.label}
            onClick={() => { setDias(p.dias); setExpandido(false); }}
            className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
              dias === p.dias
                ? "bg-primary text-primary-foreground border-primary font-semibold"
                : "border-border text-muted-foreground hover:border-primary/60"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando histórico…</p>
      ) : lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
          Nenhum treino finalizado neste período.
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {visiveis.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => navigate({ to: "/treino", search: { sessao: String(s.id) } })}
                  className="w-full text-left rounded-xl border border-border bg-card px-4 py-3 flex items-center gap-3 hover:border-primary transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold truncate">{s.nome ?? "Treino"}</span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">
                        {new Date(`${s.data}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Timer className="h-3 w-3" />{formatarDuracaoCurta(s.duracao_segundos ?? 0)}</span>
                      {s.calorias_estimadas != null && (
                        <span className="flex items-center gap-1"><Flame className="h-3 w-3" />{s.calorias_estimadas} kcal</span>
                      )}
                      <span>{s.volume.toLocaleString("pt-BR")} kg vol</span>
                      <span className={s.pct >= 100 ? "text-primary" : ""}>{s.pct}% concluído</span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </button>
              </li>
            ))}
          </ul>
          {lista.length > 5 && (
            <button
              onClick={() => setExpandido((v) => !v)}
              className="w-full text-xs text-primary py-1.5 hover:underline"
            >
              {expandido ? "Mostrar menos" : `Ver todos os ${lista.length} treinos`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
