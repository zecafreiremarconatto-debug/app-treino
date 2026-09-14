ALTER TABLE public.treinos_catalogo
  ADD COLUMN IF NOT EXISTS programa TEXT,
  ADD COLUMN IF NOT EXISTS objetivo TEXT,
  ADD COLUMN IF NOT EXISTS local TEXT,
  ADD COLUMN IF NOT EXISTS duracao_minutos INTEGER;

ALTER TABLE public.treinos_catalogo
  ADD CONSTRAINT treinos_catalogo_objetivo_check
  CHECK (objetivo IS NULL OR objetivo IN ('hipertrofia','emagrecimento','resistencia','manutencao','mobilidade'));

ALTER TABLE public.treinos_catalogo
  ADD CONSTRAINT treinos_catalogo_local_check
  CHECK (local IS NULL OR local IN ('casa','academia','ambos'));