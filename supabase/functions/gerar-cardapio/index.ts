// Edge Function: monta o cardápio com IA (Claude) em cima das metas calculadas pelo app.
// Modos: "semana" (7 dias + lista de compras) e "trocar" (3 opções para uma refeição).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const REFEICAO = {
  type: "object",
  properties: {
    nome: { type: "string", description: "ex.: Café da manhã" },
    horario: { type: "string", description: "ex.: 07:00" },
    itens: { type: "array", items: { type: "string", description: "alimento com medida caseira e gramas, ex.: 2 ovos mexidos (100 g)" } },
    kcal: { type: "number" },
    proteina_g: { type: "number" },
    carbo_g: { type: "number" },
    gordura_g: { type: "number" },
  },
  required: ["nome", "horario", "itens", "kcal", "proteina_g", "carbo_g", "gordura_g"],
};

const BASE = `Você é nutricionista brasileiro montando um cardápio prático.
- Comida comum no Brasil, barata e fácil de achar (arroz, feijão, ovos, frango, carne, frutas, legumes, leite, iogurte, tapioca, pão). Suplemento só como opção, nunca obrigatório.
- Quantidades com medida caseira E gramas. Itens curtos.
- Respeite SEMPRE alergias, restrições e alimentos que a pessoa não come.
- Preencha kcal, proteina_g, carbo_g e gordura_g de TODA refeição com a estimativa real (nunca zero).
- Cada dia deve fechar perto das metas (calorias ±5%, proteína nunca muito abaixo) e incluir verduras/frutas para bater a fibra.
- Para menor de 18 anos: nada de dieta restritiva, jejum, suplementos ou linguagem sobre emagrecer; foco em variedade e crescimento.
- Escreva em português do Brasil.
Entregue SEMPRE chamando a ferramenta.`;

function fechar(s: any): any {
  if (Array.isArray(s) || typeof s !== "object" || !s) return s;
  const o = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, k === "required" ? v : fechar(v)]));
  if (o.type === "object") o.additionalProperties = false;
  return o;
}

async function chamarIA(system: string, usuario: string, ferramenta: { name: string; input_schema: unknown }, maxTokens: number) {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("Chave da IA não configurada");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5",
      max_tokens: maxTokens,
      // sem raciocínio longo: o cardápio precisa sair dentro do tempo limite da função
      thinking: { type: "between_tools" },
      output_config: { effort: "low" },
      system,
      tools: [{ name: ferramenta.name, description: "Entrega o resultado", strict: true, input_schema: fechar(ferramenta.input_schema) }],
      tool_choice: { type: "auto" },
      messages: [{ role: "user", content: usuario }],
    }),
  });
  if (!r.ok) {
    console.error("anthropic", r.status, await r.text());
    throw new Error("Erro ao falar com a IA");
  }
  const o = await r.json();
  const saida = o.content?.find((c: any) => c.type === "tool_use")?.input;
  if (!saida || o.stop_reason === "max_tokens") throw new Error("A IA não terminou o cardápio. Tente de novo.");
  return saida;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return json({ error: "Não autenticado" }, 401);
    const body = await req.json();
    const alvo: string = body.aluno_id ?? u.user.id;

    const { data: planoOk } = await sb.rpc("tem_plano_ativo", { _user_id: alvo });
    if (!planoOk) return json({ error: "Sem plano ativo para gerar cardápio por IA" }, 403);

    // o RLS garante que só o próprio, o personal ou o admin leem este perfil
    const { data: perfil } = await sb.from("profiles").select("sexo, idade, altura, nivel_atividade").eq("user_id", alvo).maybeSingle();
    if (!perfil) return json({ error: "Perfil não encontrado" }, 404);

    const m = body.metas ?? {};
    const p = body.preferencias ?? {};
    const texto = (v: unknown) => String(v ?? "").slice(0, 400);
    const contexto = `Pessoa: ${perfil.sexo}, ${perfil.idade} anos, ${perfil.altura} cm, atividade ${perfil.nivel_atividade}.
Objetivo: ${texto(body.objetivo)}.
Metas por dia: ${+m.calorias} kcal, ${+m.proteina_g} g proteína, ${+m.carbo_g} g carbo, ${+m.gordura_g} g gordura, ${+m.fibra_g} g fibra, ${+m.agua_ml} ml água.
Refeições por dia: ${Math.min(6, Math.max(3, +p.refeicoes || 4))}.
Restrições: ${(Array.isArray(p.restricoes) ? p.restricoes : []).map(texto).join(", ") || "nenhuma"}.
Não come / não gosta: ${texto(p.nao_come) || "nada informado"}.
Gosta / quer no cardápio: ${texto(p.gosta) || "nada informado"}.`;

    if (body.modo === "trocar") {
      const r = await chamarIA(
        BASE,
        `${contexto}\n\nDê 3 opções diferentes para substituir esta refeição, com calorias e macros parecidos:\n${JSON.stringify(body.refeicao).slice(0, 1500)}`,
        { name: "opcoes", input_schema: { type: "object", properties: { opcoes: { type: "array", items: REFEICAO } }, required: ["opcoes"] } },
        2000,
      );
      return json({ ok: true, opcoes: r.opcoes ?? [] });
    }

    // a semana é montada em partes paralelas para caber no tempo limite
    const partes = await Promise.all(
      [["Segunda", "Terça", "Quarta"], ["Quinta", "Sexta"], ["Sábado", "Domingo"]].map((nomes) =>
        chamarIA(
          BASE,
          `${contexto}\n\nMonte o cardápio apenas destes dias: ${nomes.join(", ")}. Varie os pratos principais sem complicar${nomes.includes("Sábado") ? "; o fim de semana pode ter uma refeição mais livre, dentro das metas" : ""}.`,
          {
            name: "dias",
            input_schema: {
              type: "object",
              properties: { dias: { type: "array", items: { type: "object", properties: { dia: { type: "string" }, refeicoes: { type: "array", items: REFEICAO } }, required: ["dia", "refeicoes"] } } },
              required: ["dias"],
            },
          },
          8000,
        ),
      ),
    );
    const dias = partes.flatMap((x) => (Array.isArray(x.dias) ? x.dias : []));
    if (dias.length < 7) throw new Error("A IA não devolveu a semana inteira. Tente de novo.");

    const resumo = await chamarIA(
      BASE,
      `${contexto}\n\nCom base nos itens abaixo (7 dias), faça a lista de compras da semana agrupada por setor, somando quantidades, e dê até 4 orientações curtas para este objetivo.\n${dias.flatMap((d: any) => d.refeicoes.flatMap((x: any) => x.itens)).join("; ")}`,
      {
        name: "resumo",
        input_schema: {
          type: "object",
          properties: {
            compras: { type: "array", items: { type: "object", properties: { setor: { type: "string" }, itens: { type: "array", items: { type: "string" } } }, required: ["setor", "itens"] } },
            orientacoes: { type: "array", items: { type: "string" } },
          },
          required: ["compras", "orientacoes"],
        },
      },
      4000,
    );
    return json({ ok: true, cardapio: { dias, compras: resumo.compras ?? [], orientacoes: resumo.orientacoes ?? [] } });
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : "Erro inesperado" }, 500);
  }
});
