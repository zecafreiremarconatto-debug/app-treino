
# Sistema de níveis, planos e treinador virtual

## Resumo do que vai ser construído

3 papéis no banco (`admin`, `personal`, `aluno`), com o "4º papel" sendo derivado: aluno com `personal_id` preenchido = aluno-de-personal; sem = aluno-solo. Vínculo é mutável (qualquer aluno pode passar a ter personal, ou trocar, ou ficar solo de novo) — só o admin cria/altera vínculo.

Personal vê apenas alunos vinculados a ele (treinos + evolução, com permissão de editar). Admin vê e edita tudo. Aluno continua vendo só o próprio.

Plano por usuário com validade controlada manualmente pelo admin (campos já preparados para Stripe na fase seguinte). Trial de 7 dias é disparado quando o admin aprova o cadastro. Usuários atuais (Raffa, etc.) recebem plano vitalício na migração.

Cadastro novo passa a perguntar: objetivo, se quer treinador virtual, e se o primeiro treino é manual ou gerado por IA. Depois fica aguardando aprovação do admin (como já fica hoje).

Treinador virtual: feature liga/desliga por usuário no painel admin. Quando ligada + plano ativo, o usuário gera treinos novos pela IA (Lovable AI Gateway, sem custo de chave) à vontade — cada geração vira um treino novo na lista, nunca apaga nada existente.

## Banco de dados

### Roles
- Adicionar `'personal'` ao enum `app_role` (já existe `admin` e `user` — vamos manter `user` como sinônimo de aluno, sem renomear pra não quebrar nada).

### `profiles` — campos novos
- `objetivo_detalhado` (text) — texto livre do objetivo declarado no cadastro
- `personal_id` (uuid, nullable, FK para `auth.users`) — quem é o personal deste aluno; null = solo
- `treinador_virtual_ativo` (boolean, default false) — feature flag por usuário, controlada pelo admin
- `valor_plano_mensal` (numeric, nullable) — quanto o admin cobra deste usuário (info de gestão, não cobra nada)

### Nova tabela `planos_usuario`
Histórico/estado do plano por usuário. Uma linha por período de plano ativo.
- `user_id`, `tipo` (`'trial'` | `'mensal'` | `'vitalicio'`), `inicio`, `fim` (nullable para vitalício), `meses_liberados` (int, nullable), `valor_pago` (numeric, nullable), `observacao` (text), `criado_por` (uuid admin), `stripe_subscription_id` (text, nullable — preparado pra fase Stripe), `stripe_customer_id` (text, nullable)
- Função `tem_plano_ativo(user_id)` (security definer) que olha se existe linha com `fim is null` OR `fim >= today`. Usada nas RLS de funcionalidades pagas.

### `treinos` / `exercicios` / `sessoes` / `sessao_series` / `pesagens` — RLS
Reescrever policies pra permitir 3 caminhos de leitura/escrita:
1. dono (`auth.uid() = user_id`) — como hoje
2. admin (`has_role(auth.uid(), 'admin')`)
3. personal vinculado — nova função `e_personal_de(_aluno_id)` security definer que checa se `profiles.personal_id` do aluno bate com `auth.uid()` e se o requisitante tem role `personal`

### Trigger no aprovar
Quando admin marca `profiles.aprovado = true` e o usuário ainda não tem nenhuma linha em `planos_usuario`, inserir trial de 7 dias automaticamente. Isso atende "trial só quando admin aprovar".

### Migração dos usuários atuais
Pra todo usuário hoje em `profiles` (incluindo Raffa), inserir uma linha `planos_usuario` com `tipo = 'vitalicio'`, `fim = null`. Eles ficam liberados pra sempre, sem mexer no que já existe.

## UI — painel do Admin (`/admin`)

Reformular a página atual em 3 abas:

1. **Aprovações** — o que já existe hoje (pendentes / aprovados).
2. **Gestão de usuários** — lista completa com filtros (todos / só personals / só alunos / por personal). Pra cada usuário:
   - papel atual (com botão de promover a personal / rebaixar)
   - personal vinculado (dropdown com lista de personals — só admin altera)
   - status do plano (trial X dias restantes / mensal venc dd/mm / vitalício / expirado)
   - botões: "+1 mês", "+3 meses", "+6 meses", "+12 meses", "Vitalício", "Encerrar"
   - valor cobrado (input editável → grava em `profiles.valor_plano_mensal`)
   - switch "Treinador virtual liberado"
3. **Financeiro / Valores** — visão consolidada: lista de usuários com plano ativo, valor de cada, total mensal recorrente, próximos vencimentos (próximos 30 dias).

## UI — Cadastro / Onboarding

Adicionar ao final do onboarding existente (`/onboarding`) 3 perguntas:
- Objetivo (texto livre, grava em `profiles.objetivo_detalhado`)
- "Quer usar o Treinador Virtual (IA)?" (sim/não — apenas registra intenção; admin é quem libera de fato depois)
- "Como criar seu primeiro treino?" → manual (vai direto pra `/treino` vazio) | virtual (chama a IA na hora se o admin já tiver liberado; caso contrário, mostra mensagem "aguardando liberação do admin")

Continua o fluxo atual de aguardar aprovação do admin.

## UI — Painel do Personal

Nova rota `/alunos` (visível só pra quem tem role `personal`):
- Lista dos alunos vinculados (nome, objetivo, status do plano, última pesagem, último treino feito)
- Click no aluno → reusa as telas existentes `/treino`, `/dashboard`, `/nutricao` em modo "visualizando aluno X" (header com nome do aluno + botão "voltar pros meus alunos"). Implementado via context provider que sobrescreve qual `user_id` as queries usam — RLS no banco garante que só funciona se o vínculo existir.

Aba no `AppShell` aparece condicionalmente: alunos veem `Treino/Dashboard/Nutrição/Ajustes`; personal vê `Alunos/Ajustes`; admin mantém tudo + `Admin`.

## UI — Treinador Virtual (IA)

Na tela `/treino`, se `treinador_virtual_ativo` E plano ativo:
- Botão "Gerar novo treino com IA" no topo
- Modal pede: foco do treino (ex.: "perna pesada", "cardio leve"), duração estimada, equipamentos disponíveis
- Server function chama Lovable AI Gateway (modelo `google/gemini-2.5-flash`, sem chave) com prompt que devolve JSON no mesmo formato dos templates atuais
- Cria novo registro em `treinos` + `exercicios` na próxima `posicao` livre, sem tocar em nada existente
- Toast "Treino criado, role pra ver" e refetch

Se feature desligada ou plano expirado: botão fica visível mas desabilitado com tooltip explicando por quê.

## Stripe (preparação, sem implementar agora)

- Campos `stripe_subscription_id` e `stripe_customer_id` em `planos_usuario` já criados
- Campo `valor_plano_mensal` em `profiles` já existe
- Nenhuma chave, nenhum webhook, nenhum checkout nesta fase. Quando você quiser ativar cobrança automática depois, é só ligar Stripe e plugar nos campos existentes.

## Detalhes técnicos

- Todas as queries que hoje filtram por `auth.uid() = user_id` no front continuam funcionando pra alunos. Pra personal/admin verem dados de outro usuário, criar `useEffectiveUserId()` hook que devolve o `user_id` "ativo" (próprio ou do aluno selecionado) e refatorar as telas `/treino`, `/dashboard`, `/nutricao` pra usar esse hook nas queries Supabase.
- RLS faz o gate de verdade: o front só "pede"; o banco autoriza.
- `tem_plano_ativo` e `e_personal_de` são `SECURITY DEFINER STABLE` com `search_path = public` (mesmo padrão de `has_role`).
- Geração IA roda em `createServerFn` com `requireSupabaseAuth`, valida plano ativo no servidor antes de chamar o gateway, e insere via supabase autenticado (não admin).
- Trial é calculado por trigger `AFTER UPDATE` em `profiles` quando `aprovado` muda `false → true`.

## O que NÃO entra nesta fase

- Cobrança automática Stripe (só os campos)
- Tela de pagamento pro aluno (admin libera manualmente)
- Aprovação por geração de IA (decidido: plano ativo libera geração livre)
- Limite de 1 geração/mês (decidido: livre quando ativo — se quiser cap depois, é fácil adicionar contador)
