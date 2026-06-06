import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Timer } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatarDuracao } from "@/lib/treino-metrics";

type Rascunho = {
  treino_posicao: number;
  conteudo: { inicio_iso?: string | null; treino_id?: string } | null;
};

export function TreinoEmAndamentoBanner() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const userId = user?.id;

  const { data } = useQuery({
    queryKey: ["treino-em-andamento", userId],
    enabled: !!userId,
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data: rs } = await supabase
        .from("rascunhos")
        .select("treino_posicao, conteudo")
        .eq("user_id", userId!)
        .returns<Rascunho[]>();
      const ativo = (rs ?? []).find((r) => r.conteudo?.inicio_iso);
      if (!ativo) return null;
      const { data: t } = await supabase
        .from("treinos")
        .select("id, posicao, nome")
        .eq("user_id", userId!)
        .eq("posicao", ativo.treino_posicao)
        .maybeSingle();
      if (!t) return null;
      return {
        treino_id: t.id as string,
        posicao: t.posicao as number,
        nome: t.nome as string,
        inicio_iso: ativo.conteudo!.inicio_iso as string,
      };
    },
  });

  // Tick a cada segundo só quando há treino em andamento
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!data) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [data]);

  if (!data) return null;

  // Esconder quando o usuário já está retomando o mesmo treino
  const searchObj = search as Record<string, unknown> | undefined;
  const jaNoTreino =
    pathname === "/treino" &&
    !searchObj?.sessao &&
    !searchObj?.dia &&
    (searchObj?.retomar === data.posicao || searchObj?.retomar === String(data.posicao));
  if (jaNoTreino) return null;

  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(data.inicio_iso).getTime()) / 1000));

  return (
    <Link
      to="/treino"
      search={{ retomar: data.posicao }}
      className="fixed left-0 right-0 z-40 bottom-[calc(env(safe-area-inset-bottom)+64px)] sm:bottom-[calc(env(safe-area-inset-bottom)+68px)] px-4"
    >
      <div className="mx-auto max-w-2xl rounded-xl border border-primary/60 bg-primary/15 backdrop-blur px-3 py-2 flex items-center gap-3 shadow-lg shadow-primary/20 hover:bg-primary/20 transition-colors">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 animate-ping" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-primary font-semibold">Treino em andamento</div>
          <div className="text-sm font-semibold truncate">{data.nome}</div>
        </div>
        <div className="flex items-center gap-1 text-primary shrink-0">
          <Timer className="h-4 w-4" />
          <span className="font-mono text-sm font-bold tabular-nums">{formatarDuracao(elapsed)}</span>
        </div>
      </div>
    </Link>
  );
}
