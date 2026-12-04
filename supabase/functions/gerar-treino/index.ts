// Edge Function: gera um treino com IA (Claude), usando perfil, memória, histórico e catálogo.
// Modos: { modo: "preview", ... } devolve o treino SEM salvar; { modo: "salvar", treino, aluno_id } grava.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user) return json({ error: "Não autenticado" }, 401);
    const body = await req.json();
    const alvo: string = body.aluno_id ?? u.user.id;

    const { data: planoOk } = await sb.rpc("tem_plano_ativo", { _user_id: alvo });
    if (!planoOk) return json({ error: "Sem plano ativo para gerar treinos por IA" }, 403);

    const { data: cat } = await sb.from("exercicios_catalogo").select("id, nome").eq("ativo", true).limit(1000);
    const catalogo = (cat ?? []) as { id: string; nome: string }[];
    const idx = catalogo.map((c) => ({ ...c, n: norm(c.nome) }));
    const match = (nome: string) => {
      const n = norm(nome);
      return (idx.find((c) => c.n === n) ?? (idx.filter((c) => c.n.startsWith(n)).length === 1 ? idx.find((c) => c.n.startsWith(n)) : undefined))?.id ?? null;
    };

    // ---------- SALVAR ----------
    if (body.modo === "salvar") {
      const t = body.treino;
      if (!t?.nome || !Array.isArray(t.exercicios) || !t.exercicios.length) return json({ error: "Treino inválido" }, 400);
      const { data: ult } = await sb.from("treinos").select("posicao").eq("user_id", alvo)
        .order("posicao", { ascending: false }).limit(1).maybeSingle();
      const { data: novo, error: e1 } = await sb.from("treinos")
        .insert({ user_id: alvo, posicao: (ult?.posicao ?? 0) + 1, nome: String(t.nome).slice(0, 120) })
        .select("id").single();
      if (e1 || !novo) return json({ error: "Erro ao criar treino: " + e1?.message }, 500);
      const rows = t.exercicios.slice(0, 20).map((e: any, i: number) => ({
        user_id: alvo, treino_id: novo.id, ordem: i + 1, nome: String(e.nome).slice(0, 120),
        series: Math.min(20, Math.max(1, +e.series || 3)), reps: String(e.reps ?? "10").slice(0, 40),
        variacoes: String(e.variacoes ?? "").slice(0, 400), catalogo_id: e.catalogo_id ?? match(e.nome),
      }));
      const { error: e2 } = await sb.from("exercicios").insert(rows);
      if (e2) return json({ error: "Erro ao salvar exercícios: " + e2.message }, 500);
      return json({ ok: true, treino_id: novo.id, totalExercicios: rows.length });
    }

    // ---------- SUBSTITUIR EXERCÍCIO ----------
    if (body.modo === "substituir") {
      const apiKey0 = Deno.env.get("ANTHROPIC_API_KEY");
      if (!apiKey0) return json({ error: "Chave da IA não configurada" }, 500);
      const { data: mem0 } = await sb.from("memoria_treinador").select("tipo, conteudo").eq("user_id", alvo).eq("ativo", true).limit(30);
      const r0 = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": apiKey0, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({
          model: Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5",
          max_tokens: 800,
          system: `Você é personal trainer. Sugira 4 exercícios que SUBSTITUEM o exercício indicado, trabalhando o mesmo grupo muscular, com movimentos diferentes. Use EXATAMENTE nomes do catálogo. Respeite lesões/restrições. Não repita exercícios que já estão no treino. Entregue SEMPRE chamando a ferramenta.\nCatálogo:\n${catalogo.map((c) => "- " + c.nome).join("\n")}`,
          tools: [{ name: "alternativas", description: "Lista de substitutos", input_schema: { type: "object", properties: { opcoes: { type: "array", items: { type: "object", properties: { nome: { type: "string" }, motivo: { type: "string", description: "até 8 palavras" } }, required: ["nome"] } } }, required: ["opcoes"] } }],
          tool_choice: { type: "auto" },
          messages: [{ role: "user", content: `Trocar: ${body.exercicio}\nTreino: ${body.treino_nome ?? ""}\nJá no treino: ${(body.outros ?? []).join(", ")}\nMotivo da troca: ${body.motivo ?? "preferência"}\n${mem0?.length ? "Memória: " + mem0.map((m: any) => m.conteudo).join("; ") : ""}` }],
        }),
      });
      if (!r0.ok) return json({ error: "Erro ao falar com a IA" }, 502);
      const o0 = await r0.json();
      const ops = o0.content?.find((c: any) => c.type === "tool_use")?.input?.opcoes ?? [];
      return json({ ok: true, opcoes: ops.map((e: any) => { const cid = match(e.nome); return { ...e, catalogo_id: cid, no_catalogo: !!cid ? false : true }; }) });
    }

    // ---------- PREVIEW ----------
    const foco = String(body.foco ?? "").trim();
    if (!foco) return json({ error: "Diga o foco do treino" }, 400);
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return json({ error: "Chave da IA ainda não configurada (ANTHROPIC_API_KEY)" }, 500);

    const [{ data: perfil }, { data: mem }, { data: treinos }, { data: sess }, { data: pes }] = await Promise.all([
      sb.from("profiles").select("sexo, idade, altura, objetivo, objetivo_detalhado, nivel_atividade, peso_meta").eq("user_id", alvo).maybeSingle(),
      sb.from("memoria_treinador").select("tipo, conteudo").eq("user_id", alvo).eq("ativo", true).limit(50),
      sb.from("treinos").select("nome").eq("user_id", alvo).order("posicao"),
      sb.from("sessoes").select("id, nome, data").eq("user_id", alvo).order("data", { ascending: false }).limit(6),
      sb.from("pesagens").select("data, peso").eq("user_id", alvo).order("data", { ascending: false }).limit(3),
    ]);
    let cargas = "";
    const ids = (sess ?? []).map((s: any) => s.id);
    if (ids.length) {
      const { data: ser } = await sb.from("sessao_series").select("exercicio_nome, carga, reps, feito").in("sessao_id", ids).eq("feito", true).limit(400);
      const m = new Map<string, string>();
      for (const s of (ser ?? []) as any[]) if (s.carga && !m.has(s.exercicio_nome)) m.set(s.exercicio_nome, `${s.carga}kg x ${s.reps ?? "?"}`);
      cargas = [...m].slice(0, 40).map(([n, v]) => `- ${n}: ${v}`).join("\n");
    }

    const system = `Você é um personal trainer experiente e cuidadoso. Monte UM treino personalizado.
Regras:
- Use EXATAMENTE os nomes do catálogo abaixo sempre que houver equivalente; só invente nome para aquecimento, cardio, alongamento ou mobilidade.
- Respeite SEMPRE as restrições e lesões da memória. Nunca inclua exercício que agrave uma lesão.
- Use as cargas recentes para sugerir progressão realista (cite na observação, em 1 frase).
- Evite repetir exatamente os treinos que a pessoa já tem; complemente a rotina.
- 5 a 10 exercícios, séries/reps coerentes com objetivo e nível. Aquecimento no início quando fizer sentido.
- "variacoes": 2-3 opções separadas por " / ".
Entregue SEMPRE chamando a ferramenta, sem texto antes.
Catálogo:
${catalogo.map((c) => "- " + c.nome).join("\n")}`;

    const ctx = [
      perfil && `Perfil: ${JSON.stringify(perfil)}`,
      mem?.length && `Memória do treinador (lesões/preferências):\n${mem.map((m: any) => `- [${m.tipo}] ${m.conteudo}`).join("\n")}`,
      treinos?.length && `Treinos que já tem: ${treinos.map((t: any) => t.nome).join("; ")}`,
      cargas && `Cargas recentes:\n${cargas}`,
      pes?.length && `Peso recente: ${pes.map((p: any) => `${p.data}: ${p.peso}kg`).join(", ")}`,
      body.duracao_min && `Duração desejada: ${body.duracao_min} min`,
      body.equipamentos && `Equipamentos: ${body.equipamentos}`,
      body.ajuste && `Ajuste pedido sobre a versão anterior: ${body.ajuste}`,
    ].filter(Boolean).join("\n\n");

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5",
        max_tokens: 2500,
        system,
        tools: [{
          name: "entregar_treino",
          description: "Entrega o treino montado",
          input_schema: {
            type: "object",
            properties: {
              nome: { type: "string" },
              observacao: { type: "string", description: "1-2 frases: lógica do treino e progressão sugerida" },
              exercicios: { type: "array", minItems: 3, maxItems: 14, items: {
                type: "object",
                properties: { nome: { type: "string" }, series: { type: "integer" }, reps: { type: "string" }, variacoes: { type: "string" } },
                required: ["nome", "series", "reps"],
              } },
            },
            required: ["nome", "exercicios"],
          },
        }],
        tool_choice: { type: "auto" },
        messages: [{ role: "user", content: `Foco: ${foco}\n\n${ctx}` }],
      }),
    });
    if (!r.ok) {
      console.error("anthropic", r.status, await r.text());
      return json({ error: r.status === 429 ? "Muitas requisições, tente em instantes." : "Erro ao falar com a IA. Tente novamente." }, 502);
    }
    const out = await r.json();
    const t = out.content?.find((c: any) => c.type === "tool_use")?.input;
    if (!t?.exercicios?.length) return json({ error: "A IA não devolveu um treino válido. Tente de novo." }, 502);
    t.exercicios = t.exercicios.map((e: any) => {
      const cid = match(e.nome);
      return { ...e, variacoes: e.variacoes ?? "", catalogo_id: cid, no_catalogo: !!cid };
    });
    return json({ ok: true, treino: t });
  } catch (e) {
    console.error(e);
    return json({ error: "Erro inesperado" }, 500);
  }
});
