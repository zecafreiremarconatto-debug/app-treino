import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Dumbbell } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
});

type ObjetivoKey = "perder_gordura" | "ganhar_massa" | "recomposicao" | "manter" | "outros";

type Form = {
  nome: string;
  sexo: "masculino" | "feminino" | "";
  idade: string;
  altura: string;
  peso_atual: string;
  objetivos: ObjetivoKey[];
  objetivo_outros: string;
  objetivo_detalhado: string;
  peso_meta: string;
  prazo_semanas: string;
  nivel_atividade: "sedentario" | "leve" | "moderado" | "intenso" | "";
  quer_treinador_virtual: "sim" | "nao" | "";
};

const initial: Form = {
  nome: "", sexo: "", idade: "", altura: "", peso_atual: "",
  objetivos: [], objetivo_outros: "", objetivo_detalhado: "",
  peso_meta: "", prazo_semanas: "12", nivel_atividade: "",
  quer_treinador_virtual: "",
};

function OnboardingPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(initial);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login", replace: true });
  }, [user, loading, navigate]);

  if (loading || !user) return null;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const steps = [
    {
      title: "Como você quer ser chamado?",
      valid: form.nome.trim().length > 0,
      content: (
        <div className="space-y-2">
          <Label htmlFor="nome">Nome</Label>
          <Input id="nome" value={form.nome} onChange={(e) => set("nome", e.target.value)} autoFocus />
        </div>
      ),
    },
    {
      title: "Sexo",
      valid: !!form.sexo,
      content: (
        <RadioGroup value={form.sexo} onValueChange={(v) => set("sexo", v as Form["sexo"])} className="grid grid-cols-2 gap-3">
          {[{ v: "masculino", l: "Masculino" }, { v: "feminino", l: "Feminino" }].map((o) => (
            <label key={o.v} className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/10">
              <RadioGroupItem value={o.v} />
              <span>{o.l}</span>
            </label>
          ))}
        </RadioGroup>
      ),
    },
    {
      title: "Idade e altura",
      valid: +form.idade > 0 && +form.altura > 0,
      content: (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label>Idade</Label><Input type="number" inputMode="numeric" value={form.idade} onChange={(e) => set("idade", e.target.value)} /></div>
          <div className="space-y-2"><Label>Altura (cm)</Label><Input type="number" inputMode="numeric" value={form.altura} onChange={(e) => set("altura", e.target.value)} /></div>
        </div>
      ),
    },
    {
      title: "Seu peso atual (kg)",
      valid: +form.peso_atual > 0,
      content: (
        <div className="space-y-2">
          <Label>Peso (kg)</Label>
          <Input type="number" inputMode="decimal" step="0.1" value={form.peso_atual} onChange={(e) => set("peso_atual", e.target.value)} />
          <p className="text-xs text-muted-foreground">Será registrada como sua primeira pesagem.</p>
        </div>
      ),
    },
    {
      title: "Qual seu objetivo?",
      valid: form.objetivos.length > 0 && (!form.objetivos.includes("outros") || form.objetivo_outros.trim().length > 0),
      content: (
        <div className="grid gap-2">
          <p className="text-xs text-muted-foreground -mt-2 mb-2">Você pode escolher mais de um.</p>
          {[
            { v: "perder_gordura" as const, l: "Perder gordura" },
            { v: "ganhar_massa" as const, l: "Ganhar massa" },
            { v: "recomposicao" as const, l: "Recomposição corporal" },
            { v: "manter" as const, l: "Manter" },
            { v: "outros" as const, l: "Outros" },
          ].map((o) => {
            const checked = form.objetivos.includes(o.v);
            return (
              <label key={o.v} className={`flex items-center gap-3 rounded-xl border bg-card px-4 py-3 cursor-pointer ${checked ? "border-primary bg-primary/10" : "border-border"}`}>
                <Checkbox
                  checked={checked}
                  onCheckedChange={(c) => {
                    set("objetivos", c ? [...form.objetivos, o.v] : form.objetivos.filter((x) => x !== o.v));
                  }}
                />
                <span>{o.l}</span>
              </label>
            );
          })}
          {form.objetivos.includes("outros") && (
            <Textarea
              placeholder="Descreva seu objetivo"
              value={form.objetivo_outros}
              onChange={(e) => set("objetivo_outros", e.target.value)}
              className="mt-2"
            />
          )}
        </div>
      ),
    },
    {
      title: "Meta de peso e prazo",
      valid: +form.peso_meta > 0 && +form.prazo_semanas > 0,
      content: (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2"><Label>Peso meta (kg)</Label><Input type="number" inputMode="decimal" step="0.1" value={form.peso_meta} onChange={(e) => set("peso_meta", e.target.value)} /></div>
          <div className="space-y-2"><Label>Prazo (semanas)</Label><Input type="number" inputMode="numeric" value={form.prazo_semanas} onChange={(e) => set("prazo_semanas", e.target.value)} /></div>
        </div>
      ),
    },
    {
      title: "Nível de atividade",
      valid: !!form.nivel_atividade,
      content: (
        <RadioGroup value={form.nivel_atividade} onValueChange={(v) => set("nivel_atividade", v as Form["nivel_atividade"])} className="grid gap-2">
          {[
            { v: "sedentario", l: "Sedentário", d: "Pouco ou nenhum exercício" },
            { v: "leve", l: "Leve", d: "1–3 dias/semana" },
            { v: "moderado", l: "Moderado", d: "3–5 dias/semana" },
            { v: "intenso", l: "Intenso", d: "6–7 dias/semana" },
          ].map((o) => (
            <label key={o.v} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/10">
              <RadioGroupItem value={o.v} className="mt-1" />
              <div>
                <div className="font-medium">{o.l}</div>
                <div className="text-xs text-muted-foreground">{o.d}</div>
              </div>
            </label>
          ))}
        </RadioGroup>
      ),
    },
    {
      title: "Conte mais sobre seu objetivo",
      valid: true,
      content: (
        <div className="space-y-2">
          <Label>Em poucas palavras, o que você quer alcançar?</Label>
          <Textarea
            placeholder="Ex: quero perder 5kg em 3 meses, melhorar postura e ganhar resistência pra corrida..."
            value={form.objetivo_detalhado}
            onChange={(e) => set("objetivo_detalhado", e.target.value)}
            rows={4}
          />
          <p className="text-xs text-muted-foreground">Opcional. Ajuda o personal (ou a IA) a montar treinos melhores pra você.</p>
        </div>
      ),
    },
    {
      title: "Treinador Virtual com IA",
      valid: !!form.quer_treinador_virtual,
      content: (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Quer ter acesso a um treinador virtual? Ele gera treinos personalizados na hora, baseados nos seus objetivos.
          </p>
          <RadioGroup value={form.quer_treinador_virtual} onValueChange={(v) => set("quer_treinador_virtual", v as Form["quer_treinador_virtual"])} className="grid gap-2">
            {[
              { v: "sim", l: "Sim, quero usar", d: "O admin libera após aprovar seu cadastro" },
              { v: "nao", l: "Não, prefiro montar manual", d: "Você cadastra seus próprios treinos" },
            ].map((o) => (
              <label key={o.v} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/10">
                <RadioGroupItem value={o.v} className="mt-1" />
                <div>
                  <div className="font-medium">{o.l}</div>
                  <div className="text-xs text-muted-foreground">{o.d}</div>
                </div>
              </label>
            ))}
          </RadioGroup>
        </div>
      ),
    },
  ];

  const cur = steps[step];

  const finish = async () => {
    setSaving(true);
    const today = new Date().toISOString().slice(0, 10);
    const { error: pErr } = await supabase.from("profiles").update({
      nome: form.nome.trim(),
      sexo: form.sexo as "masculino" | "feminino",
      idade: +form.idade,
      altura: +form.altura,
      peso_meta: +form.peso_meta,
      prazo_semanas: +form.prazo_semanas,
      objetivo: form.objetivos.map((o) => (o === "outros" ? `outros:${form.objetivo_outros.trim()}` : o)).join(","),
      objetivo_detalhado: form.objetivo_detalhado.trim() || null,
      quer_treinador_virtual: form.quer_treinador_virtual === "sim",
      nivel_atividade: form.nivel_atividade as Form["nivel_atividade"],
      onboarding_completo: true,
      inicio_acompanhamento: today,
      updated_at: new Date().toISOString(),
    }).eq("user_id", user.id);

    if (pErr) {
      setSaving(false);
      toast.error("Erro ao salvar perfil: " + pErr.message);
      return;
    }

    const { error: wErr } = await supabase.from("pesagens").insert({
      user_id: user.id,
      data: today,
      peso: +form.peso_atual,
    });
    setSaving(false);
    if (wErr) {
      toast.error("Perfil salvo, mas erro na pesagem: " + wErr.message);
    } else {
      toast.success("Tudo pronto! Vamos criar seu primeiro treino.");
    }
    navigate({ to: "/ajustes", replace: true });
  };

  const next = () => {
    if (!cur.valid) return;
    if (step === steps.length - 1) finish();
    else setStep((s) => s + 1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground px-4 py-8 max-w-md mx-auto w-full">
      <div className="flex items-center gap-3 mb-8">
        <div className="h-10 w-10 rounded-xl bg-primary/15 ring-1 ring-primary/40 flex items-center justify-center">
          <Dumbbell className="h-5 w-5 text-primary" />
        </div>
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider">Passo {step + 1} de {steps.length}</div>
          <div className="font-display font-semibold">Vamos te conhecer</div>
        </div>
      </div>

      <div className="h-1 bg-muted rounded-full overflow-hidden mb-8">
        <div className="h-full bg-primary transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>

      <h2 className="text-2xl font-display font-bold mb-6">{cur.title}</h2>
      <div className="flex-1">{cur.content}</div>

      <div className="flex gap-3 mt-8">
        {step > 0 && (
          <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)} className="flex-1">
            Voltar
          </Button>
        )}
        <Button type="button" onClick={next} disabled={!cur.valid || saving} className="flex-1 font-semibold">
          {saving ? "Salvando…" : step === steps.length - 1 ? "Concluir" : "Continuar"}
        </Button>
      </div>
    </div>
  );
}
