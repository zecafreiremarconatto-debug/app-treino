-- Restrict sensitive columns on planos_usuario to admins only.
-- Personal trainers and the user themselves no longer see valor_pago, observacao,
-- stripe_subscription_id, stripe_customer_id via direct SELECT.
-- Admins continue to read them via public.admin_get_planos_sensitive() (SECURITY DEFINER).
REVOKE SELECT (valor_pago, observacao, stripe_subscription_id, stripe_customer_id)
  ON public.planos_usuario FROM authenticated;
REVOKE SELECT (valor_pago, observacao, stripe_subscription_id, stripe_customer_id)
  ON public.planos_usuario FROM anon;