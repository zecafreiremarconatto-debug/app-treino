// Metas diárias calculadas por fórmula (não pela IA), com limites de segurança.
// A IA só monta o cardápio em cima destes números.

export type Objetivo = "emagrecer" | "definir" | "massa" | "ganhar_peso" | "saude";

export const OBJETIVOS: { v: Objetivo; titulo: string; desc: string }[] = [
  { v: "emagrecer", titulo: "Emagrecer", desc: "Perder peso na balança" },
  { v: "definir", titulo: "Queimar gordura", desc: "Secar mantendo o músculo" },
  { v: "massa", titulo: "Ganhar músculo", desc: "Crescer com pouca gordura" },
  { v: "ganhar_peso", titulo: "Ganhar peso", desc: "Subir o peso com saúde" },
  { v: "saude", titulo: "Manter e ter saúde", desc: "Comer bem, sem mudar o peso" },
];

export const tituloObjetivo = (v: string) => OBJETIVOS.find((o) => o.v === v)?.titulo ?? v;

export type Dados = {
  objetivo: Objetivo;
  peso: number;
  altura: number; // cm
  idade: number;
  sexo: string;
  atividade: string;
  pesoMeta: number | null;
  dataAlvo: string | null; // aaaa-mm-dd
};

export type Metas = {
  calorias: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
  fibra_g: number;
  agua_ml: number;
  gasto: number;
  ajuste: number; // kcal/dia em relação ao gasto
  kgPorSemana: number;
  dataRealista: string | null;
  avisos: string[];
  menor: boolean;
};

const FATOR: Record<string, number> = { sedentario: 1.2, leve: 1.375, moderado: 1.55, intenso: 1.725 };
// Necessidade de energia para 9 a 18 anos (Institute of Medicine)
const FATOR_JOVEM_M: Record<string, number> = { sedentario: 1, leve: 1.13, moderado: 1.26, intenso: 1.42 };
const FATOR_JOVEM_F: Record<string, number> = { sedentario: 1, leve: 1.16, moderado: 1.31, intenso: 1.56 };

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const arred = (n: number, passo: number) => Math.round(n / passo) * passo;

export function dataLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function somarDias(dias: number, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + dias);
  return dataLocal(d);
}
export function diasAte(data: string) {
  return Math.round((new Date(data + "T00:00:00").getTime() - new Date(dataLocal() + "T00:00:00").getTime()) / 86400000);
}
export const dataBR = (d: string) => d.split("-").reverse().join("/");

export const usaPesoMeta = (o: Objetivo) => o !== "saude";

export function calcularMetas(d: Dados): Metas {
  const { peso, altura, idade, atividade, objetivo } = d;
  const mulher = d.sexo === "feminino" || d.sexo === "f";
  const m = altura / 100;
  const menor = idade < 18;
  const avisos: string[] = [];

  const tmb = 10 * peso + 6.25 * altura - 5 * idade + (mulher ? -161 : 5);
  const gasto = menor
    ? mulher
      ? 135.3 - 30.8 * idade + (FATOR_JOVEM_F[atividade] ?? 1.16) * (10 * peso + 934 * m) + 25
      : 88.5 - 61.9 * idade + (FATOR_JOVEM_M[atividade] ?? 1.13) * (26.7 * peso + 903 * m) + 25
    : tmb * (FATOR[atividade] ?? 1.375);

  const perder = objetivo === "emagrecer" || objetivo === "definir";
  const ganhar = objetivo === "massa" || objetivo === "ganhar_peso";
  const pesoMinimo = 18.5 * m * m;

  let ajuste = 0;
  let dataRealista: string | null = null;
  let faltaKg = 0; // distância até a meta, quando há meta e prazo válidos

  if (menor) {
    avisos.push(
      "Menor de 18 anos: o plano não corta nem força calorias. O foco é comer bem para crescer. Para mudar o peso, procure um nutricionista ou pediatra.",
    );
  } else if (perder && peso <= pesoMinimo) {
    avisos.push("Seu peso já está no limite baixo do saudável. O plano mantém o peso. Converse com um profissional.");
  } else if (perder || ganhar) {
    let meta = d.pesoMeta;
    if (perder && meta !== null && meta < pesoMinimo) {
      meta = Math.ceil(pesoMinimo);
      avisos.push(`A meta ficaria abaixo do peso saudável. Usei ${meta} kg como limite.`);
    }
    const sentidoOk = meta !== null && (perder ? meta < peso : meta > peso);
    if (meta !== null && !sentidoOk) {
      avisos.push(
        perder
          ? "O peso meta não é menor que o atual. Usei um ritmo moderado."
          : "O peso meta não é maior que o atual. Usei um ritmo moderado.",
      );
    }

    // teto de ritmo seguro em kcal/dia
    const tetoSemana = peso * (perder ? (objetivo === "definir" ? 0.0075 : 0.01) : objetivo === "massa" ? 0.004 : 0.0075);
    const tetoKcal = perder
      ? Math.min((tetoSemana * 7700) / 7, gasto * (objetivo === "definir" ? 0.2 : 0.25))
      : Math.min((tetoSemana * 7700) / 7, objetivo === "massa" ? 400 : 600);
    const padrao = perder ? Math.min(500, tetoKcal) : objetivo === "massa" ? Math.min(300, tetoKcal) : Math.min(400, tetoKcal);

    const dias = d.dataAlvo ? diasAte(d.dataAlvo) : 0;
    let kcal = padrao;
    if (sentidoOk && dias > 0) {
      faltaKg = Math.abs(meta! - peso);
      kcal = Math.min((faltaKg * 7700) / dias, tetoKcal);
    }
    ajuste = perder ? -kcal : kcal;
  }

  const piso = mulher ? 1200 : 1500;
  let calorias = arred(gasto + ajuste, 10);
  if (!menor && calorias < piso) {
    calorias = piso;
    avisos.push(`Não deixei abaixo de ${piso} kcal, o mínimo seguro sem acompanhamento.`);
  }

  const diario = Math.abs(calorias - gasto);
  const dias = d.dataAlvo ? diasAte(d.dataAlvo) : 0;
  if (faltaKg && diario * dias < faltaKg * 7700 * 0.97) {
    dataRealista = somarDias(Math.ceil((faltaKg * 7700) / diario));
    avisos.push(
      `O prazo é curto demais para fazer com saúde. No ritmo seguro, você chega lá por volta de ${dataBR(dataRealista)}.`,
    );
  }

  // com sobrepeso, proteína e gordura são calculadas sobre um peso de referência
  const pesoRef = Math.min(peso, 27 * m * m);
  const gProt = menor ? 1.3 : { emagrecer: 1.8, definir: 2.2, massa: 2, ganhar_peso: 1.6, saude: 1.4 }[objetivo];
  const proteina = arred(pesoRef * gProt, 5);
  const pctGord = menor || objetivo === "saude" ? 0.3 : 0.27;
  const gordura = arred(Math.max((calorias * pctGord) / 9, pesoRef * 0.7), 5);
  const carbo = arred(Math.max(0, calorias - proteina * 4 - gordura * 9) / 4, 5);
  const fibra = Math.round(limitar((calorias / 1000) * 14, 25, 45));
  const extra = atividade === "moderado" || atividade === "intenso" ? 500 : 0;
  const agua = arred(limitar(peso * 35 + extra, 1600, 4500), 100);

  const efetivo = calorias - gasto;
  return {
    calorias,
    proteina_g: proteina,
    carbo_g: carbo,
    gordura_g: gordura,
    fibra_g: fibra,
    agua_ml: agua,
    gasto: arred(gasto, 10),
    ajuste: menor ? 0 : arred(efetivo, 10),
    kgPorSemana: menor || Math.abs(efetivo) < 50 ? 0 : Math.round(((efetivo * 7) / 7700) * 100) / 100,
    dataRealista,
    avisos,
    menor,
  };
}
