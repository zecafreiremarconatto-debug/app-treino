
-- 1. Roles enum + user_roles table
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY user_roles_select_own ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- 2. Profiles: email + aprovado
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS aprovado boolean NOT NULL DEFAULT false;

-- 3. Admin can view/update any profile
CREATE POLICY profiles_admin_select ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY profiles_admin_update ON public.profiles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4. Replace handle_new_user: copy email, auto-approve + admin role for master user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  is_master boolean := NEW.email = 'zeca@comauto.com.br';
BEGIN
  INSERT INTO public.profiles (user_id, email, aprovado)
  VALUES (NEW.id, NEW.email, is_master)
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email,
    aprovado = public.profiles.aprovado OR is_master;

  IF is_master THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Backfill: if zeca already exists, promote
DO $$
DECLARE master_id uuid;
BEGIN
  SELECT id INTO master_id FROM auth.users WHERE email = 'zeca@comauto.com.br' LIMIT 1;
  IF master_id IS NOT NULL THEN
    INSERT INTO public.profiles (user_id, email, aprovado) VALUES (master_id, 'zeca@comauto.com.br', true)
    ON CONFLICT (user_id) DO UPDATE SET email = 'zeca@comauto.com.br', aprovado = true;
    INSERT INTO public.user_roles (user_id, role) VALUES (master_id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  -- Backfill emails for existing profiles
  UPDATE public.profiles p SET email = u.email
    FROM auth.users u WHERE p.user_id = u.id AND p.email IS NULL;
END $$;
