## Problema

Quando o usuário registra bicicleta, caminhada, esteira, prancha etc., o dashboard mostra 0 no tempo aeróbico (ou anaeróbico para isométricos). O catálogo está correto — todos esses exercícios já têm `tipo_esforco = aerobico` e `tipo_execucao = cardio`/`tempo`. O bug está no cálculo de métricas.

## Causa

`src/lib/treino-metrics.ts → calcularMetricas` calcula a duração de cada exercício como `(última série feito_em) − (primeira série feito_em)`. Cardio adiciona apenas **1 série** por padrão, e exercícios de tempo também costumam ter 1 série marcada de uma vez → `inicio === fim` → duração = 0 → não soma em `tempo_aerobico_seg`. O valor de minutos/segundos digitado pelo usuário (salvo em `reps`) nunca é usado nas métricas.

## Correção

1. **`src/lib/treino-metrics.ts`**
   - Estender `SerieFinalizada` com `tipo_execucao: "carga_reps" | "tempo" | "cardio"` e `reps: number | null` (valor digitado: segundos p/ `tempo`, minutos p/ `cardio`).
   - Em `calcularMetricas`, para cada bloco de exercício, calcular a duração assim:
     - `cardio` → soma de `reps × 60` de todas as séries feitas (minutos → segundos).
     - `tempo` → soma de `reps` de todas as séries feitas (já em segundos).
     - `carga_reps` → manter o cálculo atual (`fim − inicio`), com piso mínimo razoável quando só há 1 série (ex.: 30 s × nº de séries) para não zerar.
   - Usar essa duração tanto para `tempo_aerobico_seg`/`tempo_anaerobico_seg` quanto para o cálculo de calorias.

2. **`src/routes/treino.tsx` (`concluir`)**
   - Ao montar `seriesParaMetricas`, incluir `tipo_execucao: it.ex.tipo_execucao ?? "carga_reps"` e `reps: s.reps ? Number(s.reps) : null`.

Nenhuma mudança de schema ou no dashboard — ele já lê `tempo_aerobico_seg` direto de `sessoes`.

## Arquivos

- `src/lib/treino-metrics.ts` (tipo + lógica)
- `src/routes/treino.tsx` (passar novos campos)
