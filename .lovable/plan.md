# Excluir e renomear treinos da minha lista

Hoje só é possível apagar um treino na tela de Ajustes. A ideia é poder tirar um treino da lista "Meu Treino" direto de lá, sem perder nada do que já foi feito.

## O que muda

**Na tela Meu Treino**
- Cada treino da lista ganha um botão discreto de opções com "Renomear" e "Excluir".
- Excluir pede confirmação, avisando que o histórico dos treinos já realizados continua guardado.
- Renomear abre um campo simples para trocar o nome.
- A lista continua com a sugestão do dia e a numeração dos treinos como está.

**Na tela Ajustes**
- Continua igual, com excluir e editar como já funciona hoje (nada é removido).

**Modelos prontos**
- Excluir um treino da sua lista não afeta a Biblioteca nem os Treinos Prontos: os modelos ficam sempre disponíveis para adicionar de novo quando quiser.

**Histórico**
- Os treinos já realizados continuam aparecendo em "Treinos realizados", nos relatórios e no painel, mesmo depois de excluir o treino da lista.

## Detalhes técnicos

- Alterações apenas em `src/routes/treino.tsx`: adicionar ações por item da lista (dropdown/ícones) com `AlertDialog` para exclusão e `Dialog` para renomear, invalidando `["treinos", userId]`.
- Exclusão: `supabase.from("treinos").delete().eq("id", ...).eq("user_id", userId)`. As FKs já cobrem o resto — `exercicios.treino_id` é `ON DELETE CASCADE` e `sessoes.treino_id` é `ON DELETE SET NULL`, então sessões e séries antigas permanecem (nome/posição já ficam gravados na própria sessão). Nenhuma migração é necessária.
- Renomear: `update({ nome })` na tabela `treinos` com o mesmo filtro de `user_id`.
- Sem mudança de RLS: as políticas existentes já permitem dono, admin e personal vinculado.
