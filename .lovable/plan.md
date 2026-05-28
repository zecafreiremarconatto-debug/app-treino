
## Objetivo

Permitir importar os 4 JSONs de sessões já realizadas (formato `com_treino_mobile`) selecionando todos de uma vez. As sessões vão para `sessoes` + `sessao_series`, sem vínculo com os templates de treino.

## O que muda

Apenas `src/components/ImportExportSection.tsx`. Sem migração — as tabelas `sessoes` e `sessao_series` já existem, têm RLS por `user_id` e cobrem todos os campos necessários.

### 1. Detectar o novo formato

Acrescentar um tipo para o payload `com_treino_mobile`:

```text
{ fonte: "com_treino_mobile", sessoes: [
  { id, treino, nome, data, timestamp,
    exercicios: { "<key>": { variacao, notas, series:[{carga,reps,feito}] } } } ] }
```

Quando o JSON tiver `fonte === "com_treino_mobile"` ou a chave `sessoes`, seguir o fluxo novo. Os outros formatos continuam funcionando como hoje.

### 2. Inserir sessões

Para cada sessão do arquivo:

- `sessoes`: `id` (bigint) = `sessao.id` do JSON; `user_id`; `treino_id` = `null` (sem ligação); `treino_posicao` = `sessao.treino`; `nome` = `sessao.nome`; `data` = `sessao.data`. Usar `upsert` em `id` para tornar a reimportação idempotente.
- `sessao_series`: para cada chave em `exercicios` (ex.: `t1e1`), extrair `ordem` do sufixo `e<N>`; `exercicio_nome` = `variacao` (ou a própria chave se vazio); `variacao`, `notas` vindas do JSON; para cada item de `series` gerar uma linha com `serie_num` (1..N), `carga` (number), `reps` (int), `feito`.

Inserir as linhas de `sessao_series` em lote por sessão.

### 3. Upload múltiplo

- `<input type="file" multiple>` aceitando vários JSONs.
- Processar arquivos em sequência, somando contadores e mostrando um único toast final: `X sessões, Y séries importadas`.
- Em erro de parse de um arquivo, continuar com os outros e listar os nomes que falharam.

### 4. Invalidations

Invalidar também `["sessoes", userId]` e `["sessao_series", userId]` ao final, além das chaves atuais.

## Fora de escopo

- Não cria/edita templates de treino (`treinos`/`exercicios`).
- Não altera schema do banco.
- Não mexe em layout/visual além do `multiple` no input.
