import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Settings, Scale } from "lucide-react";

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

const ATIVIDADE_FATOR: Record<string, number> = {
  sedentario: 1.2, leve: 1.375, moderado: 1.55, intenso: 1.725,
};

function NutricaoPage() {
  const { effectiveUserId } = useEffectiveUserId();
  const userId = effectiveUserId;

  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle();
      return data;
    },
  });

  const { data: ultimaPesagem } = useQuery({
    queryKey: ["ultima-pesagem", userId],
    queryFn: async () => {
      const { data } = await supabase.from("pesagens").select("*").eq("user_id", userId)
        .order("data", { ascending: false }).limit(1).maybeSingle();
      return data;
    },
  });

  const calc = useMemo(() => {
    if (!profile || !ultimaPesagem) return null;
    const peso = Number(ultimaPesagem.peso);
    const altura = Number(profile.altura ?? 0);
    const idade = Number(profile.idade ?? 0);
    const sexo = profile.sexo ?? "m";
    if (!peso || !altura || !idade) return null;

    // Mifflin-St Jeor
    const tmb = Math.round(10 * peso + 6.25 * altura - 5 * idade + (sexo === "f" ? -161 : 5));
    const fator = ATIVIDADE_FATOR[profile.nivel_atividade ?? "moderado"] ?? 1.55;
    const tdee = Math.round(tmb * fator);

    // Target by objetivo + prazo
    let alvoCal = tdee;
    let deficitNote = "Manutenção";
    if (profile.objetivo && profile.peso_meta && profile.prazo_semanas) {
      const deltaKg = Number(profile.peso_meta) - peso; // negative if losing
      const totalKcal = deltaKg * 7700; // 1 kg ~ 7700 kcal
      const ajusteDia = Math.round(totalKcal / (Number(profile.prazo_semanas) * 7));
      alvoCal = tdee + ajusteDia;
      const tipo = deltaKg < 0 ? "Déficit" : deltaKg > 0 ? "Superávit" : "Manutenção";
      deficitNote = `${tipo} de ${Math.abs(ajusteDia)} kcal/dia`;
    } else if (profile.objetivo === "perder_gordura") {
      alvoCal = tdee - 500; deficitNote = "Déficit padrão de 500 kcal/dia";
    } else if (profile.objetivo === "ganhar_massa") {
      alvoCal = tdee + 300; deficitNote = "Superávit padrão de 300 kcal/dia";
    }

    // Macros: proteína 2g/kg, gordura 1g/kg, resto carbo
    const proteinaG = Math.round(peso * 2);
    const gorduraG = Math.round(peso * 1);
    const restoKcal = Math.max(0, alvoCal - proteinaG * 4 - gorduraG * 9);
    const carboG = Math.round(restoKcal / 4);

    return { tmb, tdee, alvoCal, deficitNote, proteinaG, gorduraG, carboG, peso };
  }, [profile, ultimaPesagem]);

  return (
    <div className="space-y-6">
      <ViewingAsBanner />
      <header>
        <h1 className="text-3xl font-display font-bold">Nutrição</h1>
        <p className="text-sm text-muted-foreground">Cálculos baseados no seu perfil e última pesagem.</p>
      </header>


      {!calc ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-3">
            <h2 className="font-display font-semibold text-lg">Faltam alguns dados</h2>
            <p className="text-sm text-muted-foreground">
              Para calcular sua meta calórica e macros, precisamos do seu perfil completo (idade, altura, sexo, nível de atividade) e da sua pesagem mais recente.
            </p>
          </div>

          <div className="grid gap-3">
            <Status
              ok={!!(profile?.idade && profile?.altura && profile?.sexo && profile?.nivel_atividade)}
              label="Perfil"
              hint="Idade, altura, sexo e nível de atividade"
            />
            <Status
              ok={!!ultimaPesagem}
              label="Pesagem"
              hint="Registre seu peso atual"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Button asChild variant="secondary">
              <Link to="/ajustes"><Settings className="h-4 w-4 mr-2" /> Completar perfil</Link>
            </Button>
            <Button asChild>
              <Link to="/dashboard"><Scale className="h-4 w-4 mr-2" /> Registrar pesagem</Link>
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            Esta tela mostra apenas os cálculos. Os dados de entrada são gerenciados em Ajustes e Dashboard.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Tile label="TMB" value={`${calc.tmb}`} unit="kcal" hint="metabolismo basal" />
            <Tile label="TDEE" value={`${calc.tdee}`} unit="kcal" hint="gasto total" />
          </div>
          <div className="rounded-2xl border border-primary/40 bg-primary/5 p-5">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Meta calórica</div>
            <div className="text-4xl font-display font-bold text-primary mt-1">{calc.alvoCal} <span className="text-base text-muted-foreground font-sans">kcal/dia</span></div>
            <div className="text-xs text-muted-foreground mt-1">{calc.deficitNote}</div>
          </div>

          <section>
            <h2 className="text-sm uppercase tracking-wider text-muted-foreground mb-2">Macros (referência)</h2>
            <div className="grid grid-cols-3 gap-3">
              <MacroTile label="Proteína" value={calc.proteinaG} ref="2 g/kg" color="text-rose-300" />
              <MacroTile label="Carbo" value={calc.carboG} ref="restante" color="text-amber-300" />
              <MacroTile label="Gordura" value={calc.gorduraG} ref="1 g/kg" color="text-sky-300" />
            </div>
          </section>

          <p className="text-xs text-muted-foreground">
            Cálculos estimativos (Mifflin-St Jeor + fator de atividade). Ajuste conforme acompanhamento.
          </p>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, unit, hint }: { label: string; value: string; unit: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-2xl font-display font-bold mt-1">{value} <span className="text-sm font-sans text-muted-foreground">{unit}</span></div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

function MacroTile({ label, value, ref, color }: { label: string; value: number; ref: string; color: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 text-center">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-2xl font-display font-bold mt-1 ${color}`}>{value}<span className="text-xs text-muted-foreground font-sans"> g</span></div>
      <div className="text-[10px] text-muted-foreground mt-0.5">{ref}</div>
    </div>
  );
}

function Status({ ok, label, hint }: { ok: boolean; label: string; hint: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <div className={`h-2.5 w-2.5 rounded-full ${ok ? "bg-success" : "bg-warning"}`} />
      <div className="flex-1">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{hint}</div>
      </div>
      <div className={`text-xs ${ok ? "text-success" : "text-warning"}`}>{ok ? "OK" : "Pendente"}</div>
    </div>
  );
}
