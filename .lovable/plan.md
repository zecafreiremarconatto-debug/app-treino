# Programa "Zeca — Queima & Resistência" (5 treinos prontos)

## O que será feito

Adicionar 5 novos modelos de treino ao catálogo de Treinos Prontos, agrupados sob a categoria **"Zeca — Queima & Resistência"**, na ordem A, B, C, D, E. Cada um com os exercícios de musculação em volume alto + 1 aeróbico obrigatório no fim.

Nada existente é alterado: os 5 treinos que já estão na sua conta (Peito + Tríceps + Core, Costas + Bíceps, Pernas, Ombro + Trapézio, Corpo Inteiro) continuam intactos.

## Observação importante sobre os nomes

No catálogo de treinos prontos hoje **não existe** nenhum programa chamado "Zeca — Recomposição" — os treinos com esse perfil estão salvos direto na sua conta ("Meu Treino"), não no catálogo. Portanto os novos 5 vão conviver com eles sem conflito: você escolhe seguir os seus treinos atuais ou adicionar os novos à conta a partir dos Treinos Prontos.

## Os 5 treinos

Todos: Intermediário, descanso 30-45s (60s nas pernas pesadas), descrição "Rotina rotativa 4-5x/semana com foco em queima calórica e resistência. Sequência: A→B→C→D→E→A. Se pular, continua na sequência." + a instrução específica do aeróbico.

1. **Zeca A — Push + Cardio** (~48 min): supino inclinado halteres, supino máquina convergente, crucifixo halteres, tríceps corda, tríceps testa, flexão, prancha frontal, esteira inclinada 12 min (5-6 km/h, 10-12%).
2. **Zeca B — Pull + Cardio** (~48 min): puxada neutra, remada baixa, pullover polia, rosca direta halteres, rosca martelo, face pull, prancha lateral, bike vertical 12 min (resistência 6-8, FC 130-150).
3. **Zeca C — Pernas Anterior + HIIT** (~50 min): leg press 45°, extensora, avanço, passada búlgara, panturrilha em pé, abdominal supra, escada/stepmill 10 min HIIT (30s forte / 30s leve).
4. **Zeca D — Ombro + Cardio** (~48 min): desenvolvimento halteres, elevação lateral, elevação posterior, face pull, encolhimento, abdominal supra, abdominal infra, elíptico 12 min (FC 140-160).
5. **Zeca E — Posterior + HIIT** (~50 min): stiff barra, mesa flexora, hip thrust, cadeira abdutora, glúteo no cabo, abdominal infra, spinning 10 min HIIT (20s sprint / 40s leve).

Conferi todos os 35 exercícios citados: existem no catálogo e estão ativos, com imagens e vídeos já vinculados. Dois têm nome um pouco diferente do que você escreveu, mas são os mesmos: `pernas_quadriceps_009` é "Avanço/afundo" e `peito_016` é "Supino na máquina convergente".

## Detalhes técnicos

- Migração adicionando coluna `sequencia_ordem integer` (nula por padrão) em `treinos_catalogo`, para ordenar A→E.
- Migração inserindo 5 linhas em `treinos_catalogo` (ids `zeca_qr_a` … `zeca_qr_e`) com `grupo_foco = 'Zeca — Queima & Resistência'`, `nivel = 'Intermediário'`, `duracao_estimada_min` 48/48/50/48/50, `sequencia_ordem` 1-5, e as linhas correspondentes em `treinos_catalogo_exercicios` (ordem, séries, reps, descanso, observação com a dica de execução). Inserts idempotentes (`ON CONFLICT DO NOTHING`).
- `src/routes/treinos-prontos.tsx`: ordenar a lista por `sequencia_ordem` (quando preenchido) antes do nome, para que A→E apareçam na sequência correta. Nenhuma tela nova.
