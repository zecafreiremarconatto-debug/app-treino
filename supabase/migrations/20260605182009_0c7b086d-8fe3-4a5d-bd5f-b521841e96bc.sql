
-- 1) Admin-only RPC for assigning/removing the 'personal' role
CREATE OR REPLACE FUNCTION public.set_personal_role(_target_user_id uuid, _grant boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem alterar papéis';
  END IF;

  IF _grant THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_target_user_id, 'personal'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    DELETE FROM public.user_roles
    WHERE user_id = _target_user_id AND role = 'personal'::app_role;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_personal_role(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_personal_role(uuid, boolean) TO authenticated;

-- 2) Column-level protection on profiles.valor_plano_mensal
REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (
  user_id, email, nome, sexo, idade, altura, peso_meta, prazo_semanas,
  objetivo, nivel_atividade, onboarding_completo, inicio_acompanhamento,
  created_at, updated_at, quer_treinador_virtual, treinador_virtual_ativo,
  personal_id, objetivo_detalhado, aprovado
) ON public.profiles TO authenticated;

-- Admin helper to read financial profile data
CREATE OR REPLACE FUNCTION public.admin_get_profile_financials()
RETURNS TABLE(user_id uuid, valor_plano_mensal numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id, p.valor_plano_mensal
  FROM public.profiles p
  WHERE public.has_role(auth.uid(), 'admin'::app_role)
$$;
REVOKE ALL ON FUNCTION public.admin_get_profile_financials() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_profile_financials() TO authenticated;

-- 3) Column-level protection on planos_usuario sensitive fields
REVOKE SELECT ON public.planos_usuario FROM authenticated;
GRANT SELECT (
  id, user_id, tipo, inicio, fim, meses_liberados,
  created_at, updated_at, criado_por
) ON public.planos_usuario TO authenticated;

-- Admin helper to read sensitive plan data
CREATE OR REPLACE FUNCTION public.admin_get_planos_sensitive()
RETURNS TABLE(
  id uuid, user_id uuid, valor_pago numeric, observacao text,
  stripe_subscription_id text, stripe_customer_id text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pu.id, pu.user_id, pu.valor_pago, pu.observacao,
         pu.stripe_subscription_id, pu.stripe_customer_id
  FROM public.planos_usuario pu
  WHERE public.has_role(auth.uid(), 'admin'::app_role)
$$;
REVOKE ALL ON FUNCTION public.admin_get_planos_sensitive() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_planos_sensitive() TO authenticated;

-- 4) Remove storage listing on the public exercicios-imagens bucket
-- Public URLs still serve files directly; this only blocks enumeration via the API.
DROP POLICY IF EXISTS "Public read exercise images" ON storage.objects;
DROP POLICY IF EXISTS "exercicios_imagens_auth_read" ON storage.objects;
