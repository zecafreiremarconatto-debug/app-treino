ALTER TABLE public.sessao_series
  ADD COLUMN IF NOT EXISTS carga_unidade text NOT NULL DEFAULT 'total',
  ADD COLUMN IF NOT EXISTS carga_total numeric;

UPDATE public.sessao_series SET carga_total = carga WHERE carga_total IS NULL AND carga IS NOT NULL;