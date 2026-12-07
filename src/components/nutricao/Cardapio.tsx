import { useState } from "react";
import { ChevronDown, Loader2, RefreshCw, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { opcoesRefeicao, salvarPlano, type Plano, type Refeicao } from "@/lib/nutricao-ia";
import { tituloObjetivo } from "@/lib/nutricao-calc";
import { cn } from "@/lib/utils";

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function Cardapio({ plano, onMudou }: { plano: Plano; onMudou: () => void }) {
  const cardapio = plano.cardapio!;
  const hoje = (new Date().getDay() + 6) % 7; // 0 = segunda
  const [dia, setDia] = useState(Math.min(hoje, cardapio.dias.length - 1));
  const [buscando, setBuscando] = useState<number | null>(null);
  const [troca, setTroca] = useState<{ dia: number; i: number; opcoes: Refeicao[] } | null>(null);
  const [compras, setCompras] = useState(false);

  const refeicoes = cardapio.dias[dia]?.refeicoes ?? [];
  const soma = (k: "kcal" | "proteina_g" | "carbo_g" | "gordura_g") => Math.round(refeicoes.reduce((t, r) => t + (r[k] || 0), 0));

  const trocar = async (i: number) => {
    setBuscando(i);
    setTroca(null);
    try {
      const opcoes = await opcoesRefeicao({
        aluno_id: plano.user_id, objetivo: plano.metas.menor ? "Alimentação saudável" : tituloObjetivo(plano.objetivo),
        metas: plano.metas, preferencias: plano.preferencias, refeicao: refeicoes[i],
      });
      setTroca({ dia, i, opcoes });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao buscar opções");
    } finally {
      setBuscando(null);
    }
  };

  const escolher = async (nova: Refeicao) => {
    if (!troca) return;
    const dias = cardapio.dias.map((d, di) =>
      di === troca.dia
        ? { ...d, refeicoes: d.refeicoes.map((r, ri) => (ri === troca.i ? { ...nova, nome: r.nome, horario: r.horario } : r)) }
        : d,
    );
    try {
      await salvarPlano({ ...plano, cardapio: { ...cardapio, dias } });
      setTroca(null);
      onMudou();
      toast.success("Refeição trocada");
    } catch {
      toast.error("Não consegui salvar a troca");
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl">Cardápio da semana</h2>
      <div className="grid grid-cols-7 gap-1">
        {cardapio.dias.map((d, i) => (
          <button key={i} onClick={() => setDia(i)}
            className={cn("rounded-xl border py-2 text-xs font-bold uppercase",
              i === dia ? "border-primary bg-primary text-primary-foreground" : "bg-card",
              i === hoje && i !== dia && "border-primary/60")}>
            {SEMANA[(i + 1) % 7]}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {cardapio.dias[dia]?.dia}: {soma("kcal")} kcal · P {soma("proteina_g")} g · C {soma("carbo_g")} g · G {soma("gordura_g")} g
      </p>

      {refeicoes.map((r, i) => (
        <article key={`${dia}-${i}`} className="rounded-2xl border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-primary">{r.horario}</div>
              <h3 className="font-display text-xl">{r.nome}</h3>
            </div>
            <button onClick={() => trocar(i)} disabled={buscando !== null}
              className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition hover:border-primary disabled:opacity-50">
              {buscando === i ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Trocar
            </button>
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {r.itens.map((item, k) => <li key={k} className="flex gap-2"><span className="text-primary">•</span>{item}</li>)}
          </ul>
          <div className="mt-2 text-[11px] text-muted-foreground">
            {r.kcal} kcal · P {r.proteina_g} g · C {r.carbo_g} g · G {r.gordura_g} g
          </div>

          {troca?.dia === dia && troca.i === i && (
            <div className="mt-3 space-y-2 border-t pt-3">
              <div className="text-xs text-muted-foreground">Toque na opção que preferir:</div>
              {troca.opcoes.map((o, k) => (
                <button key={k} onClick={() => escolher(o)}
                  className="w-full rounded-xl border bg-background p-3 text-left text-sm transition hover:border-primary active:scale-[0.98]">
                  {o.itens.join(", ")}
                  <span className="mt-1 block text-[11px] text-muted-foreground">{o.kcal} kcal · P {o.proteina_g} g</span>
                </button>
              ))}
              <button onClick={() => setTroca(null)} className="w-full text-xs text-muted-foreground">Manter a atual</button>
            </div>
          )}
        </article>
      ))}

      {cardapio.compras.length > 0 && (
        <div className="rounded-2xl border bg-card">
          <button onClick={() => setCompras(!compras)} className="flex w-full items-center justify-between p-4">
            <span className="font-display flex items-center gap-2 text-xl"><ShoppingCart className="h-5 w-5 text-primary" />Lista de compras</span>
            <ChevronDown className={cn("h-5 w-5 transition", compras && "rotate-180")} />
          </button>
          {compras && (
            <div className="space-y-3 px-4 pb-4">
              {cardapio.compras.map((c) => (
                <div key={c.setor}>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-primary">{c.setor}</div>
                  <ul className="text-sm">{c.itens.map((i, k) => <li key={k}>{i}</li>)}</ul>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground">Lista da semana original; trocas de refeição não a atualizam.</p>
            </div>
          )}
        </div>
      )}

      {cardapio.orientacoes.length > 0 && (
        <ul className="space-y-1 rounded-2xl border bg-card p-4 text-sm">
          {cardapio.orientacoes.map((o, i) => <li key={i} className="flex gap-2"><span className="text-primary">✓</span>{o}</li>)}
        </ul>
      )}
    </section>
  );
}
