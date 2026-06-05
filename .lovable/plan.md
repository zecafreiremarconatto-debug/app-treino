# Linkar treino IA ao catálogo

## Problema

Hoje `gerarTreinoIA` (em `src/lib/treino-ia.functions.ts`) insere exercícios sem `catalogo_id`. Sem isso, a UI não tem como puxar imagem, dicas, vídeo, etc. — fica igual aos 12 exercícios "soltos" que sobraram do mapeamento manual.

## Estratégia

Mesma lógica que usamos no mapeamento manual / Opção 1, mas aplicada na hora da criação:

1. **Passar o catálogo pra IA como referência** no system prompt — lista de nomes válidos do `exercicios_catalogo` (ativos). A IA é instruída a usar **exatamente** esses nomes sempre que possível, e só inventar nome novo pra aquecimento/cardio/alongamento (que naturalmente não estão no catálogo).
2. **Matchar no servidor** depois que a IA responder, antes de inserir:
   - normaliza nome (via `normalizar_nome_exercicio` no banco, ou equivalente em JS) e tenta:
     - match exato → vincula
     - match por prefixo único → vincula
     - sem match → fica sem `catalogo_id` (igual hoje)
3. **Inserir** os exercícios já com `catalogo_id` preenchido quando houver match.

## Mudanças

**`src/lib/treino-ia.functions.ts`**
- Antes de chamar a IA: `select id, nome from exercicios_catalogo where ativo = true order by ordem_listagem` (limit 1000).
- Incluir no system prompt: "Use preferencialmente nomes desta lista: [...]. Só invente nome novo pra aquecimento, cardio contínuo, alongamento ou mobilidade."
- Depois do `TreinoIASchema.parse`: pra cada exercício, achar `catalogo_id` (match exato normalizado → prefixo único). Faz isso em memória usando o catálogo já carregado.
- No `insert` de `exercicios`, incluir `catalogo_id` quando houver match.

## Fora de escopo

- Não muda UI do treino nem a tela de biblioteca.
- Não cria entradas novas no catálogo pros itens não-vinculáveis (aquecimento/cardio) — segue como antes.
- Não re-processa treinos IA antigos; só vale dos próximos em diante. (Se você quiser, depois rodamos um update one-off pra vincular o que ficou solto.)

## Confirmação

Posso aplicar?
