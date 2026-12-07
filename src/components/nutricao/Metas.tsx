import { AlertTriangle, Droplet } from "lucide-react";
import type { Metas as TMetas } from "@/lib/nutricao-calc";

const n = (v: number) => v.toLocaleString("pt-BR");

export function Metas({ metas }: { metas: TMetas }) {
  const ritmo = metas.kgPorSemana
    ? `${metas.kgPorSemana < 0 ? "−" : "+"}${Math.abs(metas.kgPorSemana).toLocaleString("pt-BR")} kg por semana`
    : "Peso estável";
  return (
    <div className="space-y-3">
      <div className="surface-sport rounded-2xl border border-primary/40 p-5">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">Por dia</div>
        <div className="text-stat text-6xl text-primary">{n(metas.calorias)}<span className="ml-2 text-base text-muted-foreground">kcal</span></div>
        <div className="mt-1 text-xs text-muted-foreground">
          Você gasta cerca de {n(metas.gasto)} kcal · {ritmo}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Macro rotulo="Proteína" valor={metas.proteina_g} cor="text-rose-300" />
        <Macro rotulo="Carbo" valor={metas.carbo_g} cor="text-amber-300" />
        <Macro rotulo="Gordura" valor={metas.gordura_g} cor="text-sky-300" />
        <Macro rotulo="Fibra" valor={metas.fibra_g} cor="text-emerald-300" />
        <div className="col-span-2 flex items-center justify-between rounded-2xl border bg-card px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Água</div>
            <div className="text-stat text-3xl text-cyan-300">{(metas.agua_ml / 1000).toLocaleString("pt-BR")} L</div>
            <div className="text-[10px] text-muted-foreground">≈ {Math.round(metas.agua_ml / 250)} copos de 250 ml</div>
          </div>
          <Droplet className="h-8 w-8 text-cyan-300/70" />
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Também no dia: frutas e verduras (pelo menos 400 g), sal até 5 g e pouco açúcar adicionado.
      </p>

      {metas.avisos.map((a) => (
        <div key={a} className="flex gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-xs">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
          <span>{a}</span>
        </div>
      ))}
    </div>
  );
}

function Macro({ rotulo, valor, cor }: { rotulo: string; valor: number; cor: string }) {
  return (
    <div className="rounded-2xl border bg-card px-2 py-3 text-center">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{rotulo}</div>
      <div className={`text-stat text-3xl ${cor}`}>{valor}<span className="ml-0.5 text-xs text-muted-foreground">g</span></div>
    </div>
  );
}
