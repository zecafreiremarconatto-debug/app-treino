import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ExercicioSchema = z.object({
  nome: z.string().min(1).max(120),
  series: z.number().int().min(1).max(20),
  reps: z.string().min(1).max(40),
  variacoes: z.string().max(400).optional().default(""),
});

const TreinoIASchema = z.object({
  nome: z.string().min(1).max(120),
  exercicios: z.array(ExercicioSchema).min(1).max(20),
});

const InputSchema = z.object({
  foco: z.string().min(1).max(200),
  duracao_min: z.number().int().min(10).max(180).optional(),
  equipamentos: z.string().max(300).optional(),
  aluno_id: z.string().uuid().optional(), // opcional: admin ou personal gera pra outro
});

export const gerarTreinoIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const targetUserId = data.aluno_id ?? userId;

    // Verifica plano ativo do alvo
    const { data: planoOk, error: pErr } = await supabase.rpc("tem_plano_ativo", { _user_id: targetUserId });
    if (pErr) throw new Error("Erro ao verificar plano");
    if (!planoOk) throw new Error("Sem plano ativo para gerar treinos por IA");

    // Verifica feature ativa + busca contexto do perfil
    const { data: profile, error: profErr } = await supabase
      .from("profiles")
      .select("sexo, idade, altura, objetivo, objetivo_detalhado, nivel_atividade, peso_meta, treinador_virtual_ativo, personal_id")
      .eq("user_id", targetUserId).maybeSingle();
    if (profErr || !profile) throw new Error("Perfil não encontrado");

    // Se for o próprio usuário, exige feature ativa. Admin/personal já tem acesso (RLS).
    if (targetUserId === userId && !profile.treinador_virtual_ativo) {
      throw new Error("Treinador virtual não liberado para sua conta");
    }

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY não configurada");

    // Carrega catálogo pra orientar a IA e linkar depois
    const { data: catalogo } = await supabase
      .from("exercicios_catalogo")
      .select("id, nome")
      .eq("ativo", true)
      .order("ordem_listagem")
      .limit(1000);
    const catalogoList = (catalogo ?? []) as { id: string; nome: string }[];

    const normalizar = (s: string) =>
      s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

    const catalogoNomes = catalogoList.map((c) => `- ${c.nome}`).join("\n");

    const systemPrompt = `Você é um personal trainer profissional. Crie UM treino personalizado em JSON.

REGRAS:
- Retorne APENAS JSON válido, sem markdown, sem texto extra.
- Schema: {"nome": "string", "exercicios": [{"nome": "string", "series": number, "reps": "string", "variacoes": "string"}]}
- "reps" é texto livre (ex: "8-10", "12 cada lado", "30s", "5min").
- "variacoes" lista 2-3 variações separadas por " / " (ex: "Barra / Halteres / Máquina").
- Inclua aquecimento curto no início e alongamento/mobilidade no fim quando fizer sentido.
- Entre 5 e 10 exercícios.
- Nome do treino deve ser descritivo (ex: "Pernas e Glúteo — foco força").

CATÁLOGO DE EXERCÍCIOS DISPONÍVEIS — use EXATAMENTE estes nomes (copie literal da lista) sempre que houver equivalente. Só invente nome novo para aquecimento, cardio contínuo, alongamento ou mobilidade que não tenha equivalente:
${catalogoNomes}`;

    const ctxLines = [
      profile.sexo && `Sexo: ${profile.sexo}`,
      profile.idade && `Idade: ${profile.idade}`,
      profile.altura && `Altura: ${profile.altura} cm`,
      profile.objetivo && `Objetivo: ${profile.objetivo}`,
      profile.objetivo_detalhado && `Detalhe do objetivo: ${profile.objetivo_detalhado}`,
      profile.nivel_atividade && `Nível: ${profile.nivel_atividade}`,
      data.duracao_min && `Duração desejada: ${data.duracao_min} min`,
      data.equipamentos && `Equipamentos: ${data.equipamentos}`,
    ].filter(Boolean).join("\n");

    const userPrompt = `Crie um treino com foco em: ${data.foco}\n\nContexto do aluno:\n${ctxLines}`;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiRes.ok) {
      const txt = await aiRes.text();
      console.error("[AI] Gateway error:", aiRes.status, txt);
      if (aiRes.status === 429) throw new Error("Limite de requisições atingido. Tente novamente em alguns minutos.");
      if (aiRes.status === 402) throw new Error("Créditos de IA esgotados. Avise o admin.");
      throw new Error("Erro interno ao gerar treino. Tente novamente.");
    }

    const aiJson = await aiRes.json();
    const content: string = aiJson?.choices?.[0]?.message?.content ?? "";
    let parsed: unknown;
    try { parsed = JSON.parse(content); } catch { throw new Error("IA retornou JSON inválido"); }

    const treinoData = TreinoIASchema.parse(parsed);

    // Próxima posição
    const { data: ult } = await supabase
      .from("treinos").select("posicao").eq("user_id", targetUserId)
      .order("posicao", { ascending: false }).limit(1).maybeSingle();
    const proxPos = (ult?.posicao ?? 0) + 1;

    // Cria treino
    const { data: novoTreino, error: tErr } = await supabase
      .from("treinos")
      .insert({ user_id: targetUserId, posicao: proxPos, nome: treinoData.nome })
      .select("id, posicao, nome").single();
    if (tErr || !novoTreino) throw new Error("Erro ao criar treino: " + (tErr?.message ?? "?"));

    // Indexa catálogo por nome normalizado pra match exato + prefixo
    const catIndex = catalogoList.map((c) => ({ id: c.id, nome: c.nome, norm: normalizar(c.nome) }));
    const matchCatalogo = (nome: string): string | null => {
      const n = normalizar(nome);
      if (!n) return null;
      const exato = catIndex.find((c) => c.norm === n);
      if (exato) return exato.id;
      const prefixo = catIndex.filter((c) => c.norm.startsWith(n + " ") || c.norm.startsWith(n));
      if (prefixo.length === 1) return prefixo[0].id;
      return null;
    };

    // Cria exercícios
    const exRows = treinoData.exercicios.map((e, i) => ({
      user_id: targetUserId,
      treino_id: novoTreino.id,
      ordem: i + 1,
      nome: e.nome,
      series: e.series,
      reps: e.reps,
      variacoes: e.variacoes ?? "",
      catalogo_id: matchCatalogo(e.nome),
    }));
    const { error: exErr } = await supabase.from("exercicios").insert(exRows);
    if (exErr) throw new Error("Erro ao salvar exercícios: " + exErr.message);

    return { ok: true, treino: novoTreino, totalExercicios: exRows.length };
  });
