## O que existe hoje

O `/dashboard` mostra apenas evolução corporal (peso, gordura, músculo) com base na tabela `pesagens`. Não há nada sobre treinos realizados.

## O que vou adicionar

Transformar o Dashboard em **duas abas** no topo:

1. **Dados** — exatamente o que existe hoje (peso, gordura, músculo, histórico de pesagens). Nada muda.
2. **Treinos** (novo) — evolução baseada em `sessoes` + `sessao_series`.

### Aba "Treinos" — conteúdo

**Cards de resumo (topo):**
- Sessões nos últimos 30 dias
- Sessões nos últimos 7 dias (com comparação vs. semana anterior — ↑/↓)
- Volume total da semana em kg (soma de `carga × reps` das séries feitas)
- Treino mais frequente no período

**Gráfico — Volume semanal (últimas 8 semanas):**
- Linha mostrando o volume total (kg levantados) por semana
- Mostra se o usuário está aumentando ou diminuindo a carga geral

**Lista — Evolução por exercício (o coração do dash):**
Para cada exercício que o usuário já fez ao menos 2x, mostra:
- Nome do exercício
- Carga máxima atual (última sessão) vs. carga máxima da sessão anterior
- Badge ↑ verde (aumentou), ↓ laranja (diminuiu) ou — (manteve), com o delta em kg
- Reps na carga máxima

Ordenado por: quem mais evoluiu no topo, quem regrediu no fim — dando feedback claro do que está progredindo.

**Histórico de sessões (últimas 10):**
- Data, nome do treino, nº de séries feitas, volume da sessão

### Como vou implementar

- Refatorar `src/routes/dashboard.tsx` para ter um `Tabs` (shadcn) com `Dados` e `Treinos`.
- Mover o conteúdo atual para um componente `DadosTab`.
- Criar `TreinosTab` com queries para `sessoes` e `sessao_series` (RLS já filtra por usuário).
- Cálculo de progressão feito client-side com `useMemo` (volumes diários, agrupamento semanal, max por exercício).
- Usar os mesmos `ChartCard`/cores já existentes para manter o visual consistente.

Nenhuma mudança de schema no banco — todos os dados já são gravados pelo fluxo de treino existente.
