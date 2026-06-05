## Diagnóstico

Olhando o código, achei o motivo de o app parecer lento ao clicar:

1. **Sem pré-carregamento ao passar o dedo/mouse.** Em `src/router.tsx` falta `defaultPreload: "intent"`. Hoje o app só começa a buscar dados *depois* do clique. Com `intent`, ele já começa quando o usuário toca/encosta no botão — sensação de "instantâneo".
2. **Cache do TanStack Query zerado.** O `QueryClient` é criado sem defaults, então toda navegação refaz queries do zero (lista de treinos, catálogo, dashboard…). Catálogo de exercícios (1000 itens) é o pior caso — recarrega toda vez que abre `/biblioteca`.
3. **Refetch on window focus ligado por padrão.** Sair e voltar pra aba dispara refetch desnecessário.
4. **Dados carregados dentro dos componentes (não em loader).** Mostra estado vazio "Carregando…" em cada navegação em vez de já chegar pronto.

## Plano de mudanças

### 1. Habilitar preload por intenção (`src/router.tsx`)
Adicionar `defaultPreload: "intent"`. Manter `defaultPreloadStaleTime: 0` pra deixar o Query controlar a frescura.

### 2. Defaults sensatos no QueryClient (`src/router.tsx`)
```
staleTime: 60_000           // 1 min sem refetch automático
gcTime: 5 * 60_000          // mantém em memória 5 min
refetchOnWindowFocus: false // sem refetch ao voltar pra aba
retry: 1
```

### 3. staleTime maior pros dados quase-estáticos
- `exercicios_catalogo` e `treinos_catalogo`: `staleTime: 10 * 60_000` (10 min) — quase nunca mudam.
- Dashboard (`pesagens`, `sessoes`, `series`): manter o default de 1 min.

### 4. Invalidação cirúrgica nas mutations
Onde hoje refaz query inteira após salvar série/carga, trocar por `queryClient.setQueryData` quando der pra atualizar localmente (resposta otimista) — clique no checkbox de série vira instantâneo.

### 5. Imagens do catálogo
Já usam `loading="lazy"`. Adicionar `decoding="async"` e `fetchpriority="low"` nos thumbs da biblioteca pra não competir com o LCP.

## Responsividade — status atual

O app **é mobile-first e responsivo**, mas não 100% sem ressalvas. O que tem hoje:
- Container `max-w-2xl` com `px-4`, breakpoints `sm:` e `lg:` em grids.
- Nav fixa inferior com `pb-[env(safe-area-inset-bottom)]` (respeita notch iOS).
- Modais `max-h-[92vh] overflow-y-auto`.

Pontos pra revisar (não obrigatórios — só se quiser que eu inclua):
- Em telas muito pequenas (320px) alguns chips de grupo podem quebrar feio agora que tiramos o scroll horizontal.
- A aba `/admin` (tabela de exercícios) provavelmente estoura no mobile — não foi desenhada pra telas pequenas.
- Modais com 2 botões no footer podem ficar apertados em <360px.

## Itens fora deste plano
- Refatorar fetching pra `loader` + `ensureQueryData` em todas as rotas (mudança grande, fica pra depois).
- Code-splitting manual (TanStack já faz por rota automaticamente).

## Pergunta antes de implementar
Quer que eu inclua a auditoria/ajustes de responsividade no mesmo turno, ou prefere só a parte de performance agora?