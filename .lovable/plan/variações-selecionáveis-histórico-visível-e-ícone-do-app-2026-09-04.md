# Variações selecionáveis, histórico visível e ícone do app

## 1. Variação como seleção (não mais texto solto)

Hoje a variação é um campo de texto livre ao lado de cada série, e a lista de variações do catálogo aparece só como texto no modal.

Mudança:
- Cada série passa a ter um **seletor de variação** (chips/menu compacto) alimentado pela lista de variações do exercício (catálogo `variacoes`, separada por " / ", ex.: "Barra / Halteres / Máquina / Polia"), mais a opção "Padrão".
- A variação continua podendo mudar de série para série (série 1 máquina, série 2 halteres).
- Ao trocar a variação de uma série, os campos de carga/reps daquela série ficam vazios e a sugestão em cinza passa a ser a do histórico **daquela variação** específica — não mais a média geral do exercício.

## 2. Carga diferente por variação (por lado vs total)

Cada variação recebe uma unidade de carga:
- **Halteres / unilateral / kettlebell** → carga informada é **por lado**; o campo mostra "kg por lado" e o app exibe o total calculado ao lado (ex.: `20 kg/lado → 40 kg total`).
- **Máquina / barra / polia / peso corporal** → carga é **total**; campo mostra "kg total".

O total calculado é o valor usado no volume dos relatórios e do dashboard, para que halteres e máquina não sejam somados de forma incoerente. A carga digitada (por lado) fica preservada para as sugestões futuras.

## 3. Treinos realizados mais evidentes

- Nova seção **"Treinos realizados"** na tela Meu Treino, acima/abaixo da lista de treinos: cartões dos últimos treinos com data, nome, duração, volume total e % de conclusão; clicar abre o relatório daquela sessão (já existente e editável).
- Filtro rápido por período reutilizando o seletor já usado no dashboard (7/15/30 dias…), com um botão "Ver todo o histórico".
- No dashboard, o bloco Histórico ganha destaque visual e link direto para essa lista.

## 4. Ícone/nome na tela inicial do celular

- Criar ícone próprio do app (maskable, 192/512 px) e `apple-touch-icon`.
- Adicionar `manifest.webmanifest` com nome curto, cor de tema e ícones, e registrar os links no `<head>` da raiz — assim, ao adicionar à tela inicial, aparece a marca do app em vez do ícone genérico.

## Detalhes técnicos

- Migração: adicionar `carga_unidade text default 'total'` e `carga_total numeric` em `sessao_series` (com GRANTs já existentes na tabela mantidos), para volume correto sem perder o valor digitado.
- `src/routes/treino.tsx`: substituir o `Input` de variação por seletor; derivar lista de variações do catálogo; mapear variação → unidade de carga; `sugestao()` passa a indexar histórico por `nome|variacao|serie_num`; ao salvar, gravar `variacao`, `carga`, `carga_unidade` e `carga_total`.
- `src/lib/treino-metrics.ts` e relatórios (`RelatorioSessao.tsx`, `RelatorioDia.tsx`, `dashboard.tsx`): volume passa a usar `carga_total` quando existir, com fallback para `carga`.
- Histórico: nova lista em `src/routes/treino.tsx` (componente próprio) consumindo `sessoes` + `sessao_series`, navegando para `?sessao=<id>`.
- PWA: `src/routes/__root.tsx` recebe `links` para manifest e ícones; arquivos de ícone gerados como assets estáticos.
