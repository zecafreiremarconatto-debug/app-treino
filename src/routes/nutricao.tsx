import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Target } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Assistente } from "@/components/nutricao/Assistente";
import { Cardapio } from "@/components/nutricao/Cardapio";
import { Metas } from "@/components/nutricao/Metas";
import { PesagemForm } from "@/components/nutricao/PesagemForm";
import { dataBR, diasAte, tituloObjetivo } from "@/lib/nutricao-calc";
import { buscarPlano, type Plano } from "@/lib/nutricao-ia";

export const Route = createFileRoute("/nutricao")({
  validateSearch: (s: Record<string, unknown>) => ({ as: typeof s.as === "string" ? s.as : undefined }),
  component: () => (
    <AuthGate>
      <AppShell>
        <NutricaoPage />
      </AppShell>
    </AuthGate>
  ),
});

function NutricaoPage() {
  const { effectiveUserId: userId } = useEffectiveUserId();
  const qc = useQueryClient();
  const [refazendo, setRefazendo] = useState(false);

  const perfil = useQuery({
    queryKey: ["profile", userId],
    enabled: !!userId,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle()).data,
  });
  const pesagem = useQuery({
    queryKey: ["ultima-pesagem", userId],
    enabled: !!userId,
    queryFn: async () =>
      (await supabase.from("pesagens").select("*").eq("user_id", userId).order("data", { ascending: false }).limit(1).maybeSingle()).data,
  });
  const plano = useQuery({ queryKey: ["plano-nutricional", userId], enabled: !!userId, queryFn: () => buscarPlano(userId) });

  const atualizar = () => {
    for (const k of ["plano-nutricional", "profile", "ultima-pesagem", "pesagens"]) qc.invalidateQueries({ queryKey: [k, userId] });
  };

  const carregando = perfil.isLoading || pesagem.isLoading || plano.isLoading || !userId;
  const p = plano.data ?? null;
  const pesoAtual = pesagem.data ? Number(pesagem.data.peso) : null;

  return (
    <div className="space-y-5">
      <ViewingAsBanner />
      <header>
        <h1 className="font-display text-3xl font-bold">Nutrição</h1>
        <p className="text-sm text-muted-foreground">Seu objetivo, suas metas do dia e o que comer.</p>
      </header>

      {carregando ? (
        <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : plano.isError ? (
        <Button variant="outline" onClick={() => plano.refetch()}>Não carregou. Tentar de novo</Button>
      ) : !p || refazendo ? (
        <Assistente
          key={userId}
          userId={userId}
          perfil={perfil.data ?? null}
          pesoAtual={pesoAtual}
          atual={p}
          onPronto={() => { setRefazendo(false); atualizar(); }}
          onCancelar={p ? () => setRefazendo(false) : undefined}
        />
      ) : (
        <>
          <Objetivo plano={p} pesoAtual={pesoAtual} />
          <Metas metas={p.metas} />
          {pesoAtual !== null && Math.abs(pesoAtual - p.peso_inicial) >= 2 && (
            <p className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
              Seu peso mudou desde que o plano foi feito. Vale ajustar o plano para recalcular as metas.
            </p>
          )}
          <PesagemForm userId={userId} ultima={pesagem.data ?? null} onSaved={atualizar} />
          {p.cardapio && <Cardapio key={userId} plano={p} onMudou={atualizar} />}
          <Button variant="outline" className="w-full" onClick={() => setRefazendo(true)}>Ajustar objetivo ou refazer cardápio</Button>
          <p className="text-[11px] text-muted-foreground">
            Valores estimados por fórmula e cardápio feito por IA. Não substitui nutricionista, principalmente com doença,
            gravidez ou uso de remédios.
          </p>
        </>
      )}
    </div>
  );
}

const kg = (v: number) => `${Number(v).toLocaleString("pt-BR")} kg`;

function Objetivo({ plano, pesoAtual }: { plano: Plano; pesoAtual: number | null }) {
  const meta = plano.peso_meta;
  const peso = pesoAtual ?? plano.peso_inicial;
  const total = meta !== null ? meta - plano.peso_inicial : 0;
  const pct = total ? Math.max(0, Math.min(100, Math.round(((peso - plano.peso_inicial) / total) * 100))) : 0;
  const faltam = plano.data_alvo ? diasAte(plano.data_alvo) : null;

  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-2">
        <Target className="h-5 w-5 text-primary" />
        <h2 className="font-display text-2xl">{plano.metas.menor ? "Comer bem" : tituloObjetivo(plano.objetivo)}</h2>
      </div>
      {meta !== null && plano.data_alvo && (
        <>
          <p className="mt-1 text-sm">
            {kg(plano.peso_inicial)} → <strong>{kg(meta)}</strong> até <strong>{dataBR(plano.data_alvo)}</strong>
          </p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>Hoje: {kg(peso)} · {pct}% do caminho</span>
            <span>{faltam! > 0 ? `faltam ${faltam} dias` : "prazo encerrado"}</span>
          </div>
        </>
      )}
    </div>
  );
}
