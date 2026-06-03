DELETE FROM public.exercicios_catalogo WHERE id = 'test_999';
REVOKE INSERT, SELECT ON public.exercicios_catalogo FROM sandbox_exec;
REVOKE INSERT, SELECT ON public.treinos_catalogo FROM sandbox_exec;
REVOKE INSERT, SELECT ON public.treinos_catalogo_exercicios FROM sandbox_exec;
REVOKE USAGE, SELECT ON SEQUENCE public.treinos_catalogo_exercicios_id_seq FROM sandbox_exec;