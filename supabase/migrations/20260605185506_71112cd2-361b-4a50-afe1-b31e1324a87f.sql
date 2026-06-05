-- 1) Limitar EXECUTE das funções administrativas a usuários autenticados
REVOKE EXECUTE ON FUNCTION public.admin_get_planos_sensitive() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_get_profile_financials() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.set_personal_role(uuid, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_get_planos_sensitive() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_profile_financials() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_personal_role(uuid, boolean) TO authenticated;

-- 2) Mover extensões do schema public para extensions
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;

ALTER EXTENSION unaccent SET SCHEMA extensions;
ALTER EXTENSION pg_trgm SET SCHEMA extensions;

-- Garantir que funções que usam unaccent continuam encontrando-o
ALTER FUNCTION public.normalizar_nome_exercicio(text) SET search_path = public, extensions;