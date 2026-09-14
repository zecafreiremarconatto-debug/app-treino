// Variações de exercício: parsing da lista do catálogo e regra de unidade de carga.
// Halteres/kettlebell/unilateral → carga informada é POR LADO (total = 2x).
// Máquina/barra/polia/peso corporal → carga informada já é o TOTAL.

export type UnidadeCarga = "total" | "por_lado";

export const VARIACAO_PADRAO = "";

export function parseVariacoes(texto?: string | null): string[] {
  if (!texto) return [];
  return texto
    .split(/[/;|\n,]+/)
    .map((v) => v.trim())
    .filter((v) => v.length > 0 && v.length <= 40)
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)
    .slice(0, 8);
}

const POR_LADO = [
  "halter", "haltere", "dumbbell", "kettlebell", "unilateral",
  "um braço", "um braco", "uma perna", "alternado", "alternada",
];

// A regra considera a variação escolhida E o nome do exercício: "Supino reto
// com halteres" é por lado mesmo na variação "Padrão"/"Neutro".
export function unidadeCarga(variacao: string, nomeExercicio?: string): UnidadeCarga {
  const v = `${variacao} ${nomeExercicio ?? ""}`.toLowerCase();
  return POR_LADO.some((t) => v.includes(t)) ? "por_lado" : "total";
}

export function cargaTotal(carga: number | null, unidade: UnidadeCarga): number | null {
  if (carga == null) return null;
  return unidade === "por_lado" ? carga * 2 : carga;
}

export function rotuloCarga(unidade: UnidadeCarga): string {
  return unidade === "por_lado" ? "kg por lado" : "kg total";
}
