import { supabase } from "@/integrations/supabase/client";

export type ExercicioIA = {
  nome: string; series: number; reps: string; variacoes?: string;
  catalogo_id?: string | null; no_catalogo?: boolean;
};
export type TreinoIA = { nome: string; observacao?: string; exercicios: ExercicioIA[] };
export type GerarTreinoInput = {
  foco: string; duracao_min?: number; equipamentos?: string; aluno_id?: string; ajuste?: string;
};

async function chamar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("gerar-treino", { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) msg = j.error; } catch { /* ignora */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

// 1) Gera uma prévia (nada é salvo ainda)
export const gerarPreviaTreino = (d: GerarTreinoInput) =>
  chamar<{ treino: TreinoIA }>({ modo: "preview", ...d }).then((r) => r.treino);

// 2) Salva o treino que a pessoa aprovou
export const salvarTreinoIA = (treino: TreinoIA, aluno_id?: string) =>
  chamar<{ totalExercicios: number }>({ modo: "salvar", treino, aluno_id });

export type OpcaoTroca = { nome: string; motivo?: string; catalogo_id: string | null; no_catalogo: boolean };
// Pede ao treinador 4 substitutos para um exercício
export const sugerirTroca = (p: { exercicio: string; treino_nome?: string; outros?: string[]; motivo?: string; aluno_id?: string }) =>
  chamar<{ opcoes: OpcaoTroca[] }>({ modo: "substituir", ...p }).then((r) => r.opcoes);
