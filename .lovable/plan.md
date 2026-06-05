
## Visão geral

Transformar o fluxo de treino em uma sessão cronometrada com relatório próprio (por sessão e por dia), e enriquecer o Dashboard com KPIs derivados (tempo total, aeróbico vs anaeróbico, descanso, volume, gasto calórico estimado). O usuário pode realizar mais de um treino no mesmo dia e ver um relatório consolidado do dia.

## 1. Banco de dados (migração)

Tabela `sessoes` — novos campos:
- `iniciado_em` timestamptz
- `finalizado_em` timestamptz
- `duracao_segundos` integer
- `calorias_estimadas` integer
- `peso_no_treino` numeric
- `tempo_aerobico_seg` integer
- `tempo_anaerobico_seg` integer
- `descanso_medio_seg` integer

Tabela `sessao_series` — novo campo:
- `feito_em` timestamptz

Tabela `exercicios_catalogo` — novo campo:
- `tipo_esforco` text check (`'aerobico'`,`'anaerobico'`), default `'anaerobico'`

Sem mudanças de RLS — políticas atuais cobrem por user_id / admin.

## 2. Tela Meu Treino — cronômetro

Em `src/routes/treino.tsx → TreinoExecucao`:

- `inicio: Date | null`, `elapsed` via `setInterval(1s)`.
- Antes de iniciar: exercícios atenuados, botão grande **"Iniciar treino"**.
- Após iniciar: cronômetro fixo no topo, botão final vira **"Finalizar treino"**.
- Marcar série como feita grava `feito_em = new Date()` no estado local (limpa se desmarcar).
- `inicio_iso` + `feito_em` persistidos em `rascunhos.conteudo` para sobreviver a refresh.
- Finalizar → confirma, calcula métricas, grava sessão + séries + métricas, abre relatório da sessão.
- Voltar para "Meu Treino" e iniciar outro treino é permitido no mesmo dia — cada sessão é gravada separadamente.

## 3. Cálculo de métricas no finalizar

A partir das séries com `feito_em` + `tipo_esforco` do catálogo:

- **Duração total**: `finalizado_em − iniciado_em`.
- **Tempo aeróbico vs anaeróbico**: para cada exercício com séries feitas, bloco ativo = `[primeira_feito_em, última_feito_em]`. Soma dos blocos por `tipo_esforco`.
- **Descanso**:
  - entre séries: diferenças entre séries consecutivas do mesmo exercício
  - entre exercícios: intervalo entre última série de um exercício e primeira do próximo
  - `descanso_medio_seg` = média geral
- **Calorias** (estimativa MET):
  ```text
  calorias = MET × peso_kg × (duracao_seg / 3600)
  ```
  MET por bloco: aeróbico 7,0 · anaeróbico 5,0 · descanso 1,5. Soma por bloco.
  `peso_kg`: última `pesagens` do usuário → fallback `profile.peso_meta` → fallback 70.

Sempre rotulado como "estimativa".

## 4. Relatório por sessão

Componente `RelatorioSessao` em `treino.tsx`, aberto após finalizar e via dashboard (`/treino?sessao=ID`):

- Cabeçalho: nome, data, duração total
- Cards: Duração, Tempo aeróbico, Tempo anaeróbico, Descanso médio, Séries concluídas, Volume total, Calorias estimadas
- Por exercício: séries feitas, melhor carga, volume, tempo ativo, descanso médio entre séries
- Comparativo curto vs última sessão do mesmo treino (volume, duração, calorias ↑/↓)
- Botões: "Voltar para Meu Treino" · "Ver relatório do dia"

## 5. Relatório do dia (novo)

Componente `RelatorioDia` em `treino.tsx`, acessível via `/treino?dia=YYYY-MM-DD`:

- Cabeçalho: data + número de sessões do dia
- Cards consolidados (soma de todas as sessões do dia): Duração total, Tempo aeróbico, Tempo anaeróbico, Volume total, Calorias estimadas, Séries totais, Descanso médio ponderado
- Linha do tempo do dia: cada sessão como um card horizontal com horário de início, duração, nome do treino, calorias — clicável → abre relatório individual
- Aviso "Você treinou Nx hoje" quando há mais de uma sessão
- Botão "Voltar"

Pontos de entrada:
- Botão no relatório de sessão ("Ver relatório do dia")
- No Dashboard, o histórico agrupa sessões por dia (ver item 6); clicar no cabeçalho do dia abre o relatório do dia
- Botão pequeno no topo de "Meu Treino" quando há ≥ 1 sessão hoje: "Resumo de hoje"

## 6. Dashboard — KPIs e melhorias

Em `src/routes/dashboard.tsx → TreinosTab` estender `useQuery(["sessoes-dash"])` para os novos campos. Cards novos (substituindo/complementando):

- Sessões / 7 dias (mantém)
- Tempo treinado / 7 dias
- Tempo aeróbico / 7 dias
- Tempo anaeróbico / 7 dias
- Volume da semana (mantém)
- Calorias estimadas / 7 dias
- Duração média por sessão (30 dias)
- Descanso médio por sessão (30 dias)

Gráficos novos:
- Calorias por semana (linha) ao lado de volume semanal
- Donut aeróbico vs anaeróbico (30 dias)

Histórico "Últimas atividades":
- Agrupar por dia. Cabeçalho do dia mostra: data, total de sessões, duração total, calorias totais — clicável → relatório do dia.
- Sob cada cabeçalho, lista das sessões daquele dia — cada uma clicável → relatório da sessão.

## 7. Catálogo

Migração de dados classificando exercícios existentes:
- `tipo_esforco = 'aerobico'` quando `grupo_muscular` ∈ {`cardio`,`aerobico`} ou nome contém `corrida|esteira|bike|elíptico|remo|pular corda` (case-insensitive)
- Demais permanecem `'anaerobico'` (default)

Admin pode editar no painel de catálogo depois.

## 8. Sessões antigas

Ficam com `—` nos novos campos. Sem retroação.

## Detalhes técnicos

- Cronômetro: `setInterval(1000)` quando `inicio` setado; cleanup no unmount.
- `feito_em` no client: ISO string ao marcar `feito=true`.
- Rotas: `validateSearch` em `/treino` passa a aceitar `sessao?: string` e `dia?: string` (YYYY-MM-DD). `TreinoPage` decide entre lista, `RelatorioSessao` ou `RelatorioDia`.
- Lookup de `tipo_esforco`: incluir no batch fetch já existente do catálogo.
- Persistência intra-treino em `rascunhos.conteudo`: `inicio_iso` + `feito_em` por série.
- Relatório do dia: filtra `sessoes` por `data = dia` e busca `sessao_series` correspondentes (uma query `in('sessao_id', ids)`).

## Fora do escopo

- Pausar/retomar cronômetro
- Countdown configurável de descanso
- Notificações/lembretes
- Recalcular métricas de sessões antigas
- Heart rate / wearables
