
ALTER TABLE public.sessoes
  ADD COLUMN IF NOT EXISTS iniciado_em timestamptz,
  ADD COLUMN IF NOT EXISTS finalizado_em timestamptz,
  ADD COLUMN IF NOT EXISTS duracao_segundos integer,
  ADD COLUMN IF NOT EXISTS calorias_estimadas integer,
  ADD COLUMN IF NOT EXISTS peso_no_treino numeric,
  ADD COLUMN IF NOT EXISTS tempo_aerobico_seg integer,
  ADD COLUMN IF NOT EXISTS tempo_anaerobico_seg integer,
  ADD COLUMN IF NOT EXISTS descanso_medio_seg integer;

ALTER TABLE public.sessao_series
  ADD COLUMN IF NOT EXISTS feito_em timestamptz;

ALTER TABLE public.exercicios_catalogo
  ADD COLUMN IF NOT EXISTS tipo_esforco text NOT NULL DEFAULT 'anaerobico';

ALTER TABLE public.exercicios_catalogo
  DROP CONSTRAINT IF EXISTS exercicios_catalogo_tipo_esforco_check;
ALTER TABLE public.exercicios_catalogo
  ADD CONSTRAINT exercicios_catalogo_tipo_esforco_check
  CHECK (tipo_esforco IN ('aerobico','anaerobico'));

UPDATE public.exercicios_catalogo
SET tipo_esforco = 'aerobico'
WHERE lower(grupo_muscular) IN ('cardio','aerobico','aeróbico')
   OR lower(nome) ~ '(corrida|esteira|bike|bicicleta|el[íi]ptic|remo|pular corda|escada|spinning|caminhada)';
