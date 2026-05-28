
-- Profiles
CREATE TABLE public.profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT,
  sexo TEXT CHECK (sexo IN ('masculino','feminino')),
  idade INT,
  altura NUMERIC,
  peso_meta NUMERIC,
  prazo_semanas INT,
  objetivo TEXT CHECK (objetivo IN ('perder_gordura','ganhar_massa','recomposicao','manter')),
  nivel_atividade TEXT CHECK (nivel_atividade IN ('sedentario','leve','moderado','intenso')),
  onboarding_completo BOOLEAN NOT NULL DEFAULT false,
  inicio_acompanhamento DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "profiles_delete_own" ON public.profiles FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Auto-create empty profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Treinos
CREATE TABLE public.treinos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  posicao INT NOT NULL,
  nome TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, posicao)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.treinos TO authenticated;
GRANT ALL ON public.treinos TO service_role;
ALTER TABLE public.treinos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "treinos_all_own" ON public.treinos FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Exercicios
CREATE TABLE public.exercicios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  treino_id UUID NOT NULL REFERENCES public.treinos(id) ON DELETE CASCADE,
  ordem INT NOT NULL,
  nome TEXT NOT NULL,
  series INT NOT NULL DEFAULT 3,
  reps TEXT NOT NULL DEFAULT '8-10',
  variacoes TEXT DEFAULT ''
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercicios TO authenticated;
GRANT ALL ON public.exercicios TO service_role;
ALTER TABLE public.exercicios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "exercicios_all_own" ON public.exercicios FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Sessoes
CREATE TABLE public.sessoes (
  id BIGINT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  treino_id UUID REFERENCES public.treinos(id) ON DELETE SET NULL,
  treino_posicao INT,
  nome TEXT,
  data DATE NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessoes TO authenticated;
GRANT ALL ON public.sessoes TO service_role;
ALTER TABLE public.sessoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessoes_all_own" ON public.sessoes FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Sessao series
CREATE TABLE public.sessao_series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sessao_id BIGINT NOT NULL REFERENCES public.sessoes(id) ON DELETE CASCADE,
  exercicio_nome TEXT NOT NULL,
  exercicio_ordem INT,
  variacao TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  serie_num INT NOT NULL,
  carga NUMERIC,
  reps INT,
  feito BOOLEAN NOT NULL DEFAULT false
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessao_series TO authenticated;
GRANT ALL ON public.sessao_series TO service_role;
ALTER TABLE public.sessao_series ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessao_series_all_own" ON public.sessao_series FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Pesagens
CREATE TABLE public.pesagens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  peso NUMERIC NOT NULL,
  gordura NUMERIC,
  musculo NUMERIC,
  agua NUMERIC,
  visceral NUMERIC,
  idade_metabolica INT,
  tmb INT,
  cintura NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pesagens TO authenticated;
GRANT ALL ON public.pesagens TO service_role;
ALTER TABLE public.pesagens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pesagens_all_own" ON public.pesagens FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Rascunhos (draft de treino em andamento)
CREATE TABLE public.rascunhos (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  treino_posicao INT NOT NULL,
  conteudo JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, treino_posicao)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rascunhos TO authenticated;
GRANT ALL ON public.rascunhos TO service_role;
ALTER TABLE public.rascunhos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rascunhos_all_own" ON public.rascunhos FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
