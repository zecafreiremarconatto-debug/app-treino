## Adicionar treinos da Raffa

**Usuário alvo:** Raffa (`raffaelamarconattoo@gmail.com`, `user_id = f45abbe5-85a8-4ea9-be9f-9858428eb166`)

**Estado atual:** Nenhum treino cadastrado — então não há risco de conflito de `posicao`.

**Ação:** Inserir via tool `supabase--insert` (operação de dados, não schema):
1. `INSERT` em `public.treinos` — 5 treinos (posições 1 a 5) com os nomes do JSON, todos amarrados ao `user_id` da Raffa.
2. `INSERT` em `public.exercicios` — todos os exercícios de cada treino, com `treino_id` correspondente, `ordem` sequencial, `nome`, `series`, `reps`, `variacoes` exatamente como no JSON.

**Observações:**
- Como ela já está logada na plataforma, ela poderá editar/excluir qualquer treino normalmente via Ajustes.
- Nada será deletado — só inserção.
- Não toco em nenhum outro usuário.