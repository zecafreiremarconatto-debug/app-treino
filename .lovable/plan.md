# Integração com Apps de Saúde (Google Fit + Apple Health)

## Contexto

O Form & Grow é um app web (PWA) em TanStack Start. Não existe conector nativo do Lovable para Google Fit nem Apple Health. A única forma de acessar esses dados é:

- **Google Fit (Android)**: via API REST do Google Fitness, com OAuth2 por usuário. Funciona no app web atual.
- **Apple Health (iOS)**: só é acessível nativamente. Exige embrulhar o app com **Capacitor** + plugin HealthKit, transformando-o em um app híbrido nativo.

O plano é em fases: Google Fit primeiro (viável agora), Apple Health depois (exige Capacitor).

---

## Fase 1 — Google Fit REST API (Android)

### Pré-requisitos (você faz no Google Cloud)
1. Criar projeto no Google Cloud Console
2. Ativar a **Fitness API** (googleapis.com/fitness)
3. Criar credenciais OAuth 2.0 (tipo Web Application)
4. Adicionar a redirect URI: `https://connector-gateway.lovable.dev/api/v1/app-users/oauth2/callback` (se usarmos o fluxo do App User Connector) **ou** a URL do app: `https://form-and-grow.lovable.app/api/google-fit/callback`
5. Copiar Client ID e Client Secret

### Escopos necessários
- `fitness.body.read` — peso, % gordura
- `fitness.activity.read` — passos, calorias, distância
- `fitness.activity.write` — escrever sessões de treino
- `fitness.heart_rate.read` — frequência cardíaca (se disponível)
- `fitness.sleep.read` — dados de sono

### Implementação no app

#### 1.1. Banco de dados — tabela de tokens
Criar tabela `google_fit_tokens` para armazenar o refresh token criptografado por usuário:

```sql
CREATE TABLE public.google_fit_tokens (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token_encrypted text NOT NULL,
  refresh_token_encrypted text NOT NULL,
  expires_at timestamptz,
  scopes text[],
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.google_fit_tokens TO authenticated;
GRANT ALL ON public.google_fit_tokens TO service_role;
ALTER TABLE public.google_fit_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "google_fit_tokens_own" ON public.google_fit_tokens
  FOR ALL TO authenticated USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

#### 1.2. OAuth Flow (server-side)
- **Server route** `/api/google-fit/callback` — recebe o código de autorização do Google, troca por tokens, cripta e salva na tabela
- **Server function** `startGoogleFitOAuth` — gera a URL de autorização com escopos e redirect
- Botão "Conectar Google Fit" na tela de Ajustes → abre popup OAuth

#### 1.3. Server functions para ler/escrever dados
- `syncGoogleFitWeight()` — lê peso corporal do Google Fit → insere em `pesagens`
- `syncGoogleFitActivity()` — lê passos, calorias, distância do dia → alimenta o dashboard
- `writeWorkoutToGoogleFit()` — ao finalizar treino, envia a sessão como atividade para o Google Fit

#### 1.4. UI — Ajustes + Dashboard
- Em **Ajustes**: cartão "Google Fit" com botão Conectar/Desconectar + status de sincronização
- Em **Dashboard**: banner "Sincronizado com Google Fit" + botão "Importar dados de hoje"
- Sincronização automática ao abrir o dashboard (se conectado)

#### 1.5. Criptografia de tokens
Reaproveitar `APP_USER_CONNECTION_KEY_SECRET` (já provisionado) para criptografar tokens antes de salvar, com o mesmo padrão AES-256-GCM usado nos connection keys.

---

## Fase 2 — Apple Health via Capacitor (iOS)

### Pré-requisitos
- Conta Apple Developer ($99/ano)
- Xcode instalado (build local ou CI)
- Capacitor adicionado ao projeto

### Implementação
1. Instalar Capacitor: `@capacitor/core`, `@capacitor/ios`, `@capacitor/cli`
2. Inicializar plataforma iOS: `npx cap add ios`
3. Plugin HealthKit: `@capacitor-community/healthkit`
4. Configurar `Info.plist` com permissões:
   - `NSHealthShareUsageDescription` — "Ler peso, atividade e treinos"
   - `NSHealthUpdateUsageDescription` — "Escrever treinos concluídos"
5. Bridge JS: funções para ler peso, passos, calorias e escrever workouts
6. O código JS chama o plugin nativo; os dados fluem para as mesmas tabelas (`pesagens`, `sessoes`)
7. Build do app iOS via Xcode → TestFlight → App Store

### Limitação
- O app iOS Capacitor é uma build separada do app web. Precisa de pipeline de build e publicação manual (Xcode + App Store Connect).
- O app web continua funcionando normalmente para quem não usa iOS.

---

## Estrutura de arquivos a criar

```
src/
  lib/
    google-fit-oauth.ts        # helpers OAuth + refresh token
    google-fit-api.ts          # chamadas REST para Google Fitness API
    google-fit.functions.ts    # server functions (sync, write workout)
  routes/
    api/google-fit/callback.ts # server route do callback OAuth
  server/
    googleFitTokens.server.ts   # save/load tokens criptografados
```

---

## Ordem de execução
1. Criar tabela + migration `google_fit_tokens`
2. Implementar OAuth flow (server route + server function + botão UI)
3. Implementar leitura de peso → sincronizar com `pesagens`
4. Implementar leitura de atividade → dashboard
5. Implementar escrita de treinos → Google Fit
6. (Fase 2) Adicionar Capacitor + HealthKit para iOS

---

## Observações
- O Google Fit REST API tem quotas; sincronização deve ser sob demanda ou no máximo 1x por abertura de dashboard.
- O refresh token do Google dura 6 meses (se `access_type=offline`). Renovamos automaticamente.
- Para Apple Health, o Capacitor é a única opção — não há API web para HealthKit.
- O Oura Ring já tem um conector App User disponível no workspace; se quiser dados de sono/readiness de forma imediata, podemos integrar Oura em paralelo.
