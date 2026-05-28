-- Lock down SECURITY DEFINER functions to least privilege
-- handle_new_user runs only via trigger, no role should call it directly
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- has_role is invoked by RLS policies as the calling user, so authenticated
-- needs EXECUTE, but anon and PUBLIC do not.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;