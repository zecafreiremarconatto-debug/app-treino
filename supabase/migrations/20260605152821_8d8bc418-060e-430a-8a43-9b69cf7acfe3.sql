
-- 1) Profiles: prevent self-escalation on personal_id and valor_plano_mensal
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND personal_id IS NOT DISTINCT FROM (SELECT p.personal_id FROM public.profiles p WHERE p.user_id = auth.uid())
    AND valor_plano_mensal IS NOT DISTINCT FROM (SELECT p.valor_plano_mensal FROM public.profiles p WHERE p.user_id = auth.uid())
  );

-- 2) Remove hardcoded admin email from handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, email, aprovado)
  VALUES (NEW.id, NEW.email, false)
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email;
  RETURN NEW;
END;
$function$;

-- 3) Restrict storage listing on exercicios-imagens to authenticated users
DROP POLICY IF EXISTS "exercicios_imagens_public_read" ON storage.objects;
DROP POLICY IF EXISTS "Public read exercicios-imagens" ON storage.objects;
CREATE POLICY "exercicios_imagens_auth_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'exercicios-imagens');

-- 4) Revoke anon EXECUTE on SECURITY DEFINER helper functions
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.e_personal_de(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.tem_plano_ativo(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.criar_trial_ao_aprovar() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.e_personal_de(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tem_plano_ativo(uuid) TO authenticated;
