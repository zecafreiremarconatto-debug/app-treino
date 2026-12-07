import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Metas } from "@/components/nutricao/Metas";
import {
  calcularMetas, dataBR, dataLocal, diasAte, OBJETIVOS, somarDias, tituloObjetivo, usaPesoMeta, type Objetivo,
} from "@/lib/nutricao-calc";
import { gerarCardapio, salvarPlano, type Plano, type Preferencias } from "@/lib/nutricao-ia";
import { cn } from "@/lib/utils";

const ATIVIDADES = [
  { v: "sedentario", l: "Parado" },
  { v: "leve", l: "1–3x semana" },
  { v: "moderado", l: "3–5x semana" },
  { v: "intenso", l: "6–7x semana" },
];
const RESTRICOES = ["Sem lactose", "Sem glúten", "Vegetariano", "Vegano", "Sem frutos do mar", "Diabetes", "Pressão alta"];
const ETAPAS = ["Calculando suas porções…", "Montando café, almoço e jantar…", "Variando os dias da semana…", "Fazendo sua lista de compras…"];
const PERFIL_OBJETIVO: Record<Objetivo, string> = {
  emagrecer: "perder_gordura", definir: "perder_gordura", massa: "ganhar_massa", ganhar_peso: "ganhar_massa", saude: "manter",
};

type Perfil = {
  sexo?: string | null; idade?: number | null; altura?: number | null; nivel_atividade?: string | null; peso_meta?: number | null;
} | null;

export function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95",
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/60")}>
      {children}
    </button>
  );
}

export function Assistente({ userId, perfil, pesoAtual, atual, onPronto, onCancelar }: {
  userId: string; perfil: Perfil; pesoAtual: number | null; atual: Plano | null;
  onPronto: () => void; onCancelar?: () => void;
}) {
  const [passo, setPasso] = useState(1);
  const [objetivo, setObjetivo] = useState<Objetivo | null>(atual?.objetivo ?? null);
  const [peso, setPeso] = useState(pesoAtual ? String(pesoAtual) : "");
  const [altura, setAltura] = useState(perfil?.altura ? String(perfil.altura) : "");
  const [idade, setIdade] = useState(perfil?.idade ? String(perfil.idade) : "");
  const [sexo, setSexo] = useState(perfil?.sexo ?? "");
  const [atividade, setAtividade] = useState(perfil?.nivel_atividade ?? "");
  const [pesoMeta, setPesoMeta] = useState(String(atual?.peso_meta ?? perfil?.peso_meta ?? ""));
  const [dataAlvo, setDataAlvo] = useState(atual?.data_alvo && diasAte(atual.data_alvo) > 7 ? atual.data_alvo : somarDias(84));
  const [pref, setPref] = useState<Preferencias>(atual?.preferencias ?? { refeicoes: 4, restricoes: [], nao_come: "", gosta: "" });
  const [gerando, setGerando] = useState(false);
  const [etapa, setEtapa] = useState(0);

  useEffect(() => {
    if (!gerando) return;
    const t = setInterval(() => setEtapa((e) => Math.min(e + 1, ETAPAS.length - 1)), 7000);
    return () => clearInterval(t);
  }, [gerando]);

  const menor = +idade > 0 && +idade < 18;
  const comMeta = !!objetivo && usaPesoMeta(objetivo) && !menor;
  const dadosOk = +peso > 25 && +altura > 100 && +idade >= 10 && !!sexo && !!atividade && (!comMeta || +pesoMeta > 25);

  const metas = useMemo(() => {
    if (!objetivo || !dadosOk) return null;
    return calcularMetas({
      objetivo, peso: +peso, altura: +altura, idade: +idade, sexo, atividade,
      pesoMeta: comMeta ? +pesoMeta : null, dataAlvo: comMeta ? dataAlvo : null,
    });
  }, [objetivo, dadosOk, peso, altura, idade, sexo, atividade, comMeta, pesoMeta, dataAlvo]);

  const criar = async () => {
    if (!objetivo || !metas) return;
    setGerando(true);
    setEtapa(0);
    try {
      const dias = comMeta ? diasAte(dataAlvo) : 0;
      const { error: e1 } = await supabase.from("profiles").update({
        idade: +idade, altura: +altura, sexo, nivel_atividade: atividade,
        objetivo: PERFIL_OBJETIVO[objetivo],
        ...(comMeta ? { peso_meta: +pesoMeta, prazo_semanas: Math.max(1, Math.round(dias / 7)) } : {}),
        updated_at: new Date().toISOString(),
      }).eq("user_id", userId);
      if (e1) throw e1;
      if (+peso !== pesoAtual) {
        const { error } = await supabase.from("pesagens").insert({ user_id: userId, data: dataLocal(), peso: +peso });
        if (error) throw error;
      }
      const cardapio = await gerarCardapio({
        aluno_id: userId, objetivo: menor ? "Alimentação saudável" : tituloObjetivo(objetivo), metas, preferencias: pref,
      });
      await salvarPlano({
        user_id: userId, objetivo, peso_inicial: +peso, peso_meta: comMeta ? +pesoMeta : null,
        data_inicio: dataLocal(), data_alvo: comMeta ? dataAlvo : null, metas, preferencias: pref, cardapio,
      });
      toast.success("Plano pronto!");
      onPronto();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : (e as { message?: string })?.message ?? "Erro ao criar o plano");
    } finally {
      setGerando(false);
    }
  };

  if (gerando) {
    return (
      <div className="surface-sport flex flex-col items-center gap-4 rounded-2xl border p-10 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <div className="font-display text-2xl">Montando seu cardápio</div>
        <p className="text-sm text-muted-foreground">{ETAPAS[etapa]}</p>
        <p className="text-xs text-muted-foreground">Leva uns 40 segundos. Não feche a tela.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1.5">
        {[1, 2, 3].map((i) => (
          <div key={i} className={cn("h-1.5 flex-1 rounded-full", i <= passo ? "bg-primary" : "bg-muted")} />
        ))}
      </div>

      {passo === 1 && (
        <section className="space-y-2">
          <h2 className="font-display text-2xl">Qual é o seu objetivo?</h2>
          {OBJETIVOS.map((o) => (
            <button key={o.v} onClick={() => { setObjetivo(o.v); setPasso(2); }}
              className={cn("flex w-full items-center justify-between rounded-2xl border bg-card p-4 text-left transition active:scale-[0.98] hover:border-primary",
                objetivo === o.v && "border-primary bg-primary/10")}>
              <span>
                <span className="font-display block text-xl">{o.titulo}</span>
                <span className="text-xs text-muted-foreground">{o.desc}</span>
              </span>
              {objetivo === o.v && <Check className="h-5 w-5 text-primary" />}
            </button>
          ))}
          {onCancelar && <Button variant="ghost" className="w-full" onClick={onCancelar}>Voltar ao meu plano</Button>}
        </section>
      )}

      {passo === 2 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl">Seus dados</h2>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5"><Label>Peso (kg)</Label><Input type="number" inputMode="decimal" step="0.1" value={peso} onChange={(e) => setPeso(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Altura (cm)</Label><Input type="number" inputMode="numeric" value={altura} onChange={(e) => setAltura(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Idade</Label><Input type="number" inputMode="numeric" value={idade} onChange={(e) => setIdade(e.target.value)} /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip on={sexo === "masculino"} onClick={() => setSexo("masculino")}>Masculino</Chip>
            <Chip on={sexo === "feminino"} onClick={() => setSexo("feminino")}>Feminino</Chip>
          </div>
          <div className="space-y-2">
            <Label>Quanto você se exercita?</Label>
            <div className="flex flex-wrap gap-2">
              {ATIVIDADES.map((a) => <Chip key={a.v} on={atividade === a.v} onClick={() => setAtividade(a.v)}>{a.l}</Chip>)}
            </div>
          </div>
          {comMeta && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5"><Label>Peso que quer (kg)</Label><Input type="number" inputMode="decimal" step="0.1" value={pesoMeta} onChange={(e) => setPesoMeta(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Até quando</Label><Input type="date" min={somarDias(14)} value={dataAlvo} onChange={(e) => setDataAlvo(e.target.value)} /></div>
            </div>
          )}
          {metas ? <Metas metas={metas} /> : <p className="text-sm text-muted-foreground">Preencha tudo para ver suas metas.</p>}
          {metas?.dataRealista && (
            <Button variant="outline" className="w-full" onClick={() => setDataAlvo(metas.dataRealista!)}>
              Usar a data segura ({dataBR(metas.dataRealista)})
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setPasso(1)}>Voltar</Button>
            <Button onClick={() => setPasso(3)} disabled={!metas}>Continuar</Button>
          </div>
        </section>
      )}

      {passo === 3 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl">Do seu jeito</h2>
          <div className="space-y-2">
            <Label>Refeições por dia</Label>
            <div className="flex gap-2">
              {[3, 4, 5, 6].map((r) => <Chip key={r} on={pref.refeicoes === r} onClick={() => setPref({ ...pref, refeicoes: r })}>{r}</Chip>)}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Alguma restrição?</Label>
            <div className="flex flex-wrap gap-2">
              {RESTRICOES.map((r) => {
                const on = pref.restricoes.includes(r);
                return (
                  <Chip key={r} on={on} onClick={() => setPref({ ...pref, restricoes: on ? pref.restricoes.filter((x) => x !== r) : [...pref.restricoes, r] })}>{r}</Chip>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5"><Label>O que você não come</Label><Input placeholder="ex.: peixe, jiló" value={pref.nao_come} onChange={(e) => setPref({ ...pref, nao_come: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>O que não pode faltar</Label><Input placeholder="ex.: arroz e feijão, café" value={pref.gosta} onChange={(e) => setPref({ ...pref, gosta: e.target.value })} /></div>
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="outline" onClick={() => setPasso(2)}>Voltar</Button>
            <Button onClick={criar} disabled={!metas}><Sparkles className="mr-2 h-4 w-4" />Criar meu cardápio</Button>
          </div>
        </section>
      )}
    </div>
  );
}
