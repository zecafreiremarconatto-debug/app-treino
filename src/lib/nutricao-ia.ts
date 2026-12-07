import { supabase } from "@/integrations/supabase/client";
import type { Metas, Objetivo } from "@/lib/nutricao-calc";

export type Refeicao = {
  nome: string;
  horario: string;
  itens: string[];
  kcal: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
};
export type Cardapio = {
  dias: { dia: string; refeicoes: Refeicao[] }[];
  compras: { setor: string; itens: string[] }[];
  orientacoes: string[];
};
export type Preferencias = { refeicoes: number; restricoes: string[]; nao_come: string; gosta: string };

export type Plano = {
  user_id: string;
  objetivo: Objetivo;
  peso_inicial: number;
  peso_meta: number | null;
  data_inicio: string;
  data_alvo: string | null;
  metas: Metas;
  preferencias: Preferencias;
  cardapio: Cardapio | null;
};

async function chamar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("gerar-cardapio", { body });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const msg = ctx ? await ctx.json().then((j) => j?.error).catch(() => null) : null;
    throw new Error(msg ?? "Não consegui falar com a IA. Tente de novo.");
  }
  return data as T;
}

type Pedido = { aluno_id: string; objetivo: string; metas: Metas; preferencias: Preferencias };

export const gerarCardapio = (p: Pedido) =>
  chamar<{ cardapio: Cardapio }>({ ...p, modo: "semana" }).then((r) => r.cardapio);

export const opcoesRefeicao = (p: Pedido & { refeicao: Refeicao }) =>
  chamar<{ opcoes: Refeicao[] }>({ ...p, modo: "trocar" }).then((r) => r.opcoes);

export async function buscarPlano(userId: string): Promise<Plano | null> {
  const { data, error } = await supabase.from("planos_nutricionais").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data as unknown as Plano | null;
}

export async function salvarPlano(plano: Plano) {
  const { error } = await supabase
    .from("planos_nutricionais")
    .upsert({ ...plano, updated_at: new Date().toISOString() } as never);
  if (error) throw error;
}
