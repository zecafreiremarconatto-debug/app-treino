UPDATE public.exercicios e
SET catalogo_id = c.id
FROM public.exercicios_catalogo c
WHERE e.catalogo_id IS NULL
  AND lower(trim(c.nome)) = lower(trim(e.nome));