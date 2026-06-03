## Summary
Add a "Ver vídeo" button next to each exercise name in the training execution screen. Tapping it opens a YouTube search pre-formatted with the exercise name + gender-optimized terms (read from the user's `profiles.sexo`). No new database fields or manual URL registration needed.

## Changes

### 1. `src/hooks/use-auth.tsx` — expose `sexo` in auth context
- Add `sexo: string | null` to `ProfileInfo` interface.
- In `loadProfile`, select `sexo` alongside `aprovado` and `onboarding_completo` from `profiles`.
- Include `sexo` in the `setProfile` call.

### 2. `src/routes/treino.tsx` — add video button in exercise cards
- Import the `Play` icon from `lucide-react`.
- Inside `TreinoExecucao`, accept a new `sexo` prop (or read it via `useAuth()` directly).
- Add helper function `abrirVideo(nomeExercicio: string, sexoUsuario: string | null)`:
  - `genero = sexoUsuario === 'masculino' ? 'masculino' : 'feminino'`
  - `termoBusca = \`${nomeExercicio} forma correta ${genero} academia\``
  - `window.open(\`https://www.youtube.com/results?search_query=${encodeURIComponent(termoBusca)}\`, '_blank')`
- In each exercise card header (where `{it.ex.nome}` is rendered), wrap the name in a flex row and place a small icon button (ghost variant, icon-only) immediately after the name. The button calls `abrirVideo(it.ex.nome, sexo)`.
- Keep the button compact (e.g. `h-7 w-7`) so it does not clutter the card. Use `shrink-0` to prevent wrap issues.

## Behavior
- If `sexo` is `'masculino'` → search term ends with `masculino academia`.
- If `sexo` is anything else (including `null`, empty, or `'feminino'`) → defaults to `feminino academia`.
- Opens in a new tab so the user stays in the app during training.

## No other changes required
- No new database columns.
- No changes to JSON import/export.
- No manual video URL registration.