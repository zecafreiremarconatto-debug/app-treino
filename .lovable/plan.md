# Mostrar "treino em casa" no app

A marcação de casa/academia foi gravada apenas no banco de dados — nenhuma tela usa essa informação ainda. É por isso que você não encontrou nada mudado no app. Este plano deixa isso visível e utilizável.

## 1. Filtro na tela Treinos (aba Exercícios)

- Nova linha de botões acima dos grupos musculares: **Todos · Em casa · Academia**.
- "Em casa" mostra os exercícios marcados como casa **e** os marcados como ambos.
- "Academia" mostra os de academia **e** os de ambos.
- O filtro funciona junto com a busca e com o filtro de grupo, e entra no "Limpar filtros".

## 2. Sinalização nos cartões e no detalhe

- Cada cartão de exercício ganha uma etiqueta discreta: "Casa", "Academia" ou "Casa e academia".
- A mesma etiqueta aparece na janela de detalhes do exercício, junto das etiquetas de grupo e nível.

## 3. Administração do catálogo

- No formulário de edição de exercício do painel administrativo, adicionar o campo **Local** (casa / academia / ambos), para poder corrigir ou classificar novos exercícios sem precisar de banco de dados.

## Detalhes técnicos

- `src/routes/biblioteca.tsx`: incluir `local` no `select`; estado `local: "todos" | "casa" | "academia"`; filtro `local === "todos" || e.local === local || e.local === "ambos"`; chips no mesmo padrão visual dos grupos; `Badge` no cartão e no `ExercicioModal`.
- `src/components/admin/CatalogoTab.tsx`: adicionar `local` ao tipo `ExCat`, ao `select`, ao formulário (Select com as três opções) e ao payload de insert/update; default `academia`.
- Sem migração: a coluna `local` já existe em `exercicios_catalogo` com restrição para casa/academia/ambos.
