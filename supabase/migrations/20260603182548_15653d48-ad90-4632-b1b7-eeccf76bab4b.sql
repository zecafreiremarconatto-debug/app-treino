-- 1. New columns on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS objetivo_detalhado text,
  ADD COLUMN IF NOT EXISTS personal_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS treinador_virtual_ativo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quer_treinador_virtual boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS valor_plano_mensal numeric;

CREATE INDEX IF NOT EXISTS profiles_personal_id_idx ON public.profiles(personal_id);

-- 2. New table: planos_usuario
CREATE TABLE IF NOT EXISTS public.planos_usuario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('trial','mensal','vitalicio')),
  inicio date NOT NULL DEFAULT current_date,
  fim date,
  meses_liberados integer,
  valor_pago numeric,
  observacao text,
  criado_por uuid,
  stripe_subscription_id text,
  stripe_customer_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.planos_usuario TO authenticated;
GRANT ALL ON public.planos_usuario TO service_role;

CREATE INDEX IF NOT EXISTS planos_usuario_user_id_idx ON public.planos_usuario(user_id);
CREATE INDEX IF NOT EXISTS planos_usuario_fim_idx ON public.planos_usuario(fim);

ALTER TABLE public.planos_usuario ENABLE ROW LEVEL SECURITY;

-- 3. Security definer functions
CREATE OR REPLACE FUNCTION public.tem_plano_ativo(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.planos_usuario
    WHERE user_id = _user_id
      AND (fim IS NULL OR fim >= current_date)
  )
$$;

CREATE OR REPLACE FUNCTION public.e_personal_de(_aluno_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = _aluno_id
      AND p.personal_id = auth.uid()
      AND public.has_role(auth.uid(), 'personal'::app_role)
  )
$$;

-- 4. planos_usuario RLS policies
DROP POLICY IF EXISTS planos_select_own_or_admin_or_personal ON public.planos_usuario;
CREATE POLICY planos_select_own_or_admin_or_personal ON public.planos_usuario
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.e_personal_de(user_id)
  );

DROP POLICY IF EXISTS planos_admin_all ON public.planos_usuario;
CREATE POLICY planos_admin_all ON public.planos_usuario
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- 5. Profiles: add personal-can-view-own-alunos policy
DROP POLICY IF EXISTS profiles_personal_select_alunos ON public.profiles;
CREATE POLICY profiles_personal_select_alunos ON public.profiles
  FOR SELECT TO authenticated
  USING (public.e_personal_de(user_id));

-- 6. RLS on data tables: dono OR admin OR personal vinculado
DROP POLICY IF EXISTS treinos_all_own ON public.treinos;
CREATE POLICY treinos_select ON public.treinos FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY treinos_insert ON public.treinos FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY treinos_update ON public.treinos FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY treinos_delete ON public.treinos FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));

DROP POLICY IF EXISTS exercicios_all_own ON public.exercicios;
CREATE POLICY exercicios_select ON public.exercicios FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY exercicios_insert ON public.exercicios FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY exercicios_update ON public.exercicios FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY exercicios_delete ON public.exercicios FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));

DROP POLICY IF EXISTS sessoes_all_own ON public.sessoes;
CREATE POLICY sessoes_select ON public.sessoes FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY sessoes_insert ON public.sessoes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY sessoes_update ON public.sessoes FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY sessoes_delete ON public.sessoes FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));

DROP POLICY IF EXISTS sessao_series_all_own ON public.sessao_series;
CREATE POLICY sessao_series_select ON public.sessao_series FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY sessao_series_insert ON public.sessao_series FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY sessao_series_update ON public.sessao_series FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY sessao_series_delete ON public.sessao_series FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));

DROP POLICY IF EXISTS pesagens_all_own ON public.pesagens;
CREATE POLICY pesagens_select ON public.pesagens FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY pesagens_insert ON public.pesagens FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY pesagens_update ON public.pesagens FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));
CREATE POLICY pesagens_delete ON public.pesagens FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role) OR public.e_personal_de(user_id));

-- 7. Trigger: criar trial de 7 dias quando admin aprova
CREATE OR REPLACE FUNCTION public.criar_trial_ao_aprovar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.aprovado = true AND (OLD.aprovado IS DISTINCT FROM true) THEN
    IF NOT EXISTS (SELECT 1 FROM public.planos_usuario WHERE user_id = NEW.user_id) THEN
      INSERT INTO public.planos_usuario (user_id, tipo, inicio, fim, observacao, criado_por)
      VALUES (NEW.user_id, 'trial', current_date, current_date + INTERVAL '7 days', 'Trial automático na aprovação', NEW.user_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_criar_trial_ao_aprovar ON public.profiles;
CREATE TRIGGER trg_criar_trial_ao_aprovar
  AFTER UPDATE OF aprovado ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.criar_trial_ao_aprovar();

-- 8. updated_at function + trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_planos_updated_at ON public.planos_usuario;
CREATE TRIGGER trg_planos_updated_at
  BEFORE UPDATE ON public.planos_usuario
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Backfill: vitalicio para todos os aprovados existentes
INSERT INTO public.planos_usuario (user_id, tipo, inicio, fim, observacao)
SELECT p.user_id, 'vitalicio', current_date, NULL, 'Usuário pré-existente (migração)'
FROM public.profiles p
WHERE p.aprovado = true
  AND NOT EXISTS (SELECT 1 FROM public.planos_usuario pu WHERE pu.user_id = p.user_id);