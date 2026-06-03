GRANT INSERT, SELECT ON public.exercicios_catalogo TO sandbox_exec;
GRANT INSERT, SELECT ON public.treinos_catalogo TO sandbox_exec;
GRANT INSERT, SELECT ON public.treinos_catalogo_exercicios TO sandbox_exec;
GRANT USAGE, SELECT ON SEQUENCE public.treinos_catalogo_exercicios_id_seq TO sandbox_exec;