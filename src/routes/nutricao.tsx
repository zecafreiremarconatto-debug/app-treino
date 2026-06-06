import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";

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
  const qc = useQueryClient();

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

  const perfilOk = !!(profile?.idade && profile?.altura && profile?.sexo && profile?.nivel_atividade);
  const pesagemOk = !!ultimaPesagem;

  const calc = useMemo(() => {
    if (!profile || !ultimaPesagem) return null;
    const peso = Number(ultimaPesagem.peso);
    const altura = Number(profile.altura ?? 0);
    const idade = Number(profile.idade ?? 0);
    const sexo = profile.sexo ?? "m";
    if (!peso || !altura || !idade) return null;

    const tmb = Math.round(10 * peso + 6.25 * altura - 5 * idade + (sexo === "f" || sexo === "feminino" ? -161 : 5));
    const fator = ATIVIDADE_FATOR[profile.nivel_atividade ?? "moderado"] ?? 1.55;
    const tdee = Math.round(tmb * fator);

    let alvoCal = tdee;
    let deficitNote = "Manutenção";
    if (profile.objetivo && profile.peso_meta && profile.prazo_semanas) {
      const deltaKg = Number(profile.peso_meta) - peso;
      const totalKcal = deltaKg * 7700;
      const ajusteDia = Math.round(totalKcal / (Number(profile.prazo_semanas) * 7));
      alvoCal = tdee + ajusteDia;
      const tipo = deltaKg < 0 ? "Déficit" : deltaKg > 0 ? "Superávit" : "Manutenção";
      deficitNote = `${tipo} de ${Math.abs(ajusteDia)} kcal/dia`;
    } else if (profile.objetivo === "perder_gordura") {
      alvoCal = tdee - 500; deficitNote = "Déficit padrão de 500 kcal/dia";
    } else if (profile.objetivo === "ganhar_massa") {
      alvoCal = tdee + 300; deficitNote = "Superávit padrão de 300 kcal/dia";
    }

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
          <div className="rounded-2xl border border-dashed border-border p-5 space-y-2">
            <h2 className="font-display font-semibold text-lg">Preencha os dados abaixo</h2>
            <p className="text-sm text-muted-foreground">
              Para calcular sua meta calórica e macros, precisamos do seu perfil e da sua pesagem mais recente. Você pode preencher tudo aqui mesmo.
            </p>
          </div>

          {!perfilOk && userId && (
            <PerfilInlineForm
              userId={userId}
              profile={profile}
              onSaved={() => qc.invalidateQueries({ queryKey: ["profile", userId] })}
            />
          )}

          {perfilOk && !pesagemOk && userId && (
            <PesagemInlineForm
              userId={userId}
              ultima={ultimaPesagem}
              onSaved={() => {
                qc.invalidateQueries({ queryKey: ["ultima-pesagem", userId] });
                qc.invalidateQueries({ queryKey: ["pesagens", userId] });
              }}
            />
          )}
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

          {userId && (
            <PesagemInlineForm
              userId={userId}
              ultima={ultimaPesagem}
              onSaved={() => {
                qc.invalidateQueries({ queryKey: ["ultima-pesagem", userId] });
                qc.invalidateQueries({ queryKey: ["pesagens", userId] });
              }}
              compact
            />
          )}

          <p className="text-xs text-muted-foreground">
            Cálculos estimativos (Mifflin-St Jeor + fator de atividade). Ajuste conforme acompanhamento.
          </p>
        </>
      )}
    </div>
  );
}

function PerfilInlineForm({
  userId, profile, onSaved,
}: { userId: string; profile: any; onSaved: () => void }) {
  const [idade, setIdade] = useState("");
  const [altura, setAltura] = useState("");
  const [sexo, setSexo] = useState<string>("");
  const [nivel, setNivel] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setIdade(profile.idade ? String(profile.idade) : "");
    setAltura(profile.altura ? String(profile.altura) : "");
    setSexo(profile.sexo ?? "");
    setNivel(profile.nivel_atividade ?? "");
  }, [profile]);

  const save = async () => {
    if (!+idade || !+altura || !sexo || !nivel) {
      toast.error("Preencha todos os campos.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      idade: +idade,
      altura: +altura,
      sexo,
      nivel_atividade: nivel,
      updated_at: new Date().toISOString(),
    }).eq("user_id", userId);
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success("Perfil atualizado"); onSaved(); }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div>
        <h3 className="font-display font-semibold">Perfil</h3>
        <p className="text-xs text-muted-foreground">Idade, altura, sexo e nível de atividade.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Idade</Label><Input type="number" inputMode="numeric" value={idade} onChange={(e) => setIdade(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Altura (cm)</Label><Input type="number" inputMode="numeric" value={altura} onChange={(e) => setAltura(e.target.value)} /></div>
      </div>
      <div className="space-y-2">
        <Label>Sexo</Label>
        <RadioGroup value={sexo} onValueChange={setSexo} className="grid grid-cols-2 gap-2">
          {[{ v: "masculino", l: "Masculino" }, { v: "feminino", l: "Feminino" }].map((o) => (
            <label key={o.v} className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/10">
              <RadioGroupItem value={o.v} />
              <span className="text-sm">{o.l}</span>
            </label>
          ))}
        </RadioGroup>
      </div>
      <div className="space-y-2">
        <Label>Nível de atividade</Label>
        <RadioGroup value={nivel} onValueChange={setNivel} className="grid gap-2">
          {[
            { v: "sedentario", l: "Sedentário", d: "Pouco ou nenhum exercício" },
            { v: "leve", l: "Leve", d: "1–3 dias/semana" },
            { v: "moderado", l: "Moderado", d: "3–5 dias/semana" },
            { v: "intenso", l: "Intenso", d: "6–7 dias/semana" },
          ].map((o) => (
            <label key={o.v} className="flex items-start gap-2 rounded-xl border border-border bg-background px-3 py-2 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/10">
              <RadioGroupItem value={o.v} className="mt-0.5" />
              <div>
                <div className="text-sm font-medium">{o.l}</div>
                <div className="text-[11px] text-muted-foreground">{o.d}</div>
              </div>
            </label>
          ))}
        </RadioGroup>
      </div>
      <Button onClick={save} disabled={saving} className="w-full font-semibold">
        {saving ? "Salvando…" : "Salvar perfil"}
      </Button>
    </div>
  );
}

function PesagemInlineForm({
  userId, ultima, onSaved, compact,
}: { userId: string; ultima: any; onSaved: () => void; compact?: boolean }) {
  const hoje = new Date().toISOString().slice(0, 10);
  const [open, setOpen] = useState(!compact);
  const [data, setData] = useState(hoje);
  const [peso, setPeso] = useState("");
  const [gordura, setGordura] = useState("");
  const [musculo, setMusculo] = useState("");
  const [cintura, setCintura] = useState("");
  const [saving, setSaving] = useState(false);

  // Pré-preencher com a última pesagem como referência
  useEffect(() => {
    if (!ultima) return;
    setPeso(ultima.peso ? String(ultima.peso) : "");
    setGordura(ultima.gordura != null ? String(ultima.gordura) : "");
    setMusculo(ultima.musculo != null ? String(ultima.musculo) : "");
    setCintura(ultima.cintura != null ? String(ultima.cintura) : "");
  }, [ultima]);

  const save = async () => {
    if (!+peso) { toast.error("Informe o peso."); return; }
    setSaving(true);
    const { error } = await supabase.from("pesagens").insert({
      user_id: userId,
      data: data || hoje,
      peso: +peso,
      gordura: gordura ? +gordura : null,
      musculo: musculo ? +musculo : null,
      cintura: cintura ? +cintura : null,
    });
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Pesagem registrada");
      onSaved();
      if (compact) setOpen(false);
    }
  };

  if (compact && !open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full rounded-2xl border border-dashed border-border bg-card/50 p-3 text-sm text-muted-foreground hover:border-primary hover:text-foreground transition"
      >
        + Registrar nova pesagem
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-display font-semibold">Nova pesagem</h3>
          <p className="text-xs text-muted-foreground">
            {ultima
              ? `Última: ${ultima.peso} kg em ${ultima.data}. Atualize os campos.`
              : "Registre seu peso atual para começar."}
          </p>
        </div>
        {compact && (
          <button onClick={() => setOpen(false)} className="text-xs text-muted-foreground hover:text-foreground">
            Cancelar
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Data</Label><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Peso (kg) *</Label><Input type="number" inputMode="decimal" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Gordura (%)</Label><Input type="number" inputMode="decimal" step="0.1" value={gordura} onChange={(e) => setGordura(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Músculo (kg)</Label><Input type="number" inputMode="decimal" step="0.1" value={musculo} onChange={(e) => setMusculo(e.target.value)} /></div>
        <div className="space-y-1.5 col-span-2"><Label>Cintura (cm)</Label><Input type="number" inputMode="decimal" step="0.1" value={cintura} onChange={(e) => setCintura(e.target.value)} /></div>
      </div>
      <Button onClick={save} disabled={saving} className="w-full font-semibold">
        {saving ? "Salvando…" : "Salvar pesagem"}
      </Button>
      <p className="text-[11px] text-muted-foreground">
        Para o histórico completo (gráficos, todas as métricas), acesse o Dashboard.
      </p>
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
