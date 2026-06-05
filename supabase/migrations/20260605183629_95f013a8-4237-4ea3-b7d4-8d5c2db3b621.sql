CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION public.normalizar_nome_exercicio(nome TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
AS $$
BEGIN
  RETURN regexp_replace(
    lower(unaccent(coalesce(nome, ''))),
    '\s+', ' ', 'g'
  );
END;
$$;

WITH matches AS (
  SELECT
    e.id AS exercicio_id,
    c.id AS catalogo_id,
    COUNT(*) OVER (PARTITION BY e.id) AS qtd_matches
  FROM public.exercicios e
  INNER JOIN public.exercicios_catalogo c
    ON public.normalizar_nome_exercicio(e.nome) = public.normalizar_nome_exercicio(c.nome)
  WHERE e.catalogo_id IS NULL
)
UPDATE public.exercicios
SET catalogo_id = m.catalogo_id
FROM matches m
WHERE exercicios.id = m.exercicio_id
  AND m.qtd_matches = 1;