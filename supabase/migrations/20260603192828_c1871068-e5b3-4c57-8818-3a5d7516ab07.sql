CREATE TABLE IF NOT EXISTS public.exercicios_catalogo (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  grupo_muscular TEXT NOT NULL,
  grupo_secundario TEXT,
  nivel TEXT NOT NULL CHECK (nivel IN ('Iniciante','Intermediário','Avançado')),
  equipamento TEXT[] DEFAULT '{}',
  execucao TEXT,
  dicas TEXT,
  variacoes TEXT,
  prompt_imagem TEXT,
  imagem_url TEXT,
  termos_youtube TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  ordem_listagem INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exercicios_catalogo_grupo_idx ON public.exercicios_catalogo(grupo_muscular);
CREATE INDEX IF NOT EXISTS exercicios_catalogo_nivel_idx ON public.exercicios_catalogo(nivel);
CREATE INDEX IF NOT EXISTS exercicios_catalogo_ativo_idx ON public.exercicios_catalogo(ativo);
GRANT SELECT ON public.exercicios_catalogo TO authenticated;
GRANT ALL ON public.exercicios_catalogo TO service_role;
ALTER TABLE public.exercicios_catalogo ENABLE ROW LEVEL SECURITY;
CREATE POLICY exercicios_catalogo_select ON public.exercicios_catalogo
  FOR SELECT TO authenticated USING (ativo = true OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY exercicios_catalogo_admin_insert ON public.exercicios_catalogo
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY exercicios_catalogo_admin_update ON public.exercicios_catalogo
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY exercicios_catalogo_admin_delete ON public.exercicios_catalogo
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE OR REPLACE FUNCTION public.set_updated_at_exercicios_catalogo()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS trg_exercicios_catalogo_updated_at ON public.exercicios_catalogo;
CREATE TRIGGER trg_exercicios_catalogo_updated_at
  BEFORE UPDATE ON public.exercicios_catalogo
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_exercicios_catalogo();

CREATE TABLE IF NOT EXISTS public.treinos_catalogo (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  grupo_foco TEXT NOT NULL,
  nivel TEXT NOT NULL,
  duracao_estimada_min INT,
  descricao TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS treinos_catalogo_grupo_idx ON public.treinos_catalogo(grupo_foco);
GRANT SELECT ON public.treinos_catalogo TO authenticated;
GRANT ALL ON public.treinos_catalogo TO service_role;
ALTER TABLE public.treinos_catalogo ENABLE ROW LEVEL SECURITY;
CREATE POLICY treinos_catalogo_select ON public.treinos_catalogo
  FOR SELECT TO authenticated USING (ativo = true OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY treinos_catalogo_admin_insert ON public.treinos_catalogo
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY treinos_catalogo_admin_update ON public.treinos_catalogo
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY treinos_catalogo_admin_delete ON public.treinos_catalogo
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE IF NOT EXISTS public.treinos_catalogo_exercicios (
  id BIGSERIAL PRIMARY KEY,
  treino_catalogo_id TEXT NOT NULL REFERENCES public.treinos_catalogo(id) ON DELETE CASCADE,
  exercicio_catalogo_id TEXT NOT NULL REFERENCES public.exercicios_catalogo(id) ON DELETE CASCADE,
  ordem INT NOT NULL,
  series TEXT,
  reps TEXT,
  descanso TEXT,
  observacao TEXT
);
CREATE INDEX IF NOT EXISTS tce_treino_idx ON public.treinos_catalogo_exercicios(treino_catalogo_id, ordem);
GRANT SELECT ON public.treinos_catalogo_exercicios TO authenticated;
GRANT ALL ON public.treinos_catalogo_exercicios TO service_role;
ALTER TABLE public.treinos_catalogo_exercicios ENABLE ROW LEVEL SECURITY;
CREATE POLICY tce_select ON public.treinos_catalogo_exercicios
  FOR SELECT TO authenticated USING (true);
CREATE POLICY tce_admin_insert ON public.treinos_catalogo_exercicios
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY tce_admin_update ON public.treinos_catalogo_exercicios
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY tce_admin_delete ON public.treinos_catalogo_exercicios
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

ALTER TABLE public.exercicios
  ADD COLUMN IF NOT EXISTS catalogo_id TEXT REFERENCES public.exercicios_catalogo(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS exercicios_catalogo_id_idx ON public.exercicios(catalogo_id);

DROP POLICY IF EXISTS "Public read exercise images" ON storage.objects;
CREATE POLICY "Public read exercise images" ON storage.objects
  FOR SELECT USING (bucket_id = 'exercicios-imagens');
DROP POLICY IF EXISTS "Admin upload exercise images" ON storage.objects;
CREATE POLICY "Admin upload exercise images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'exercicios-imagens' AND public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admin update exercise images" ON storage.objects;
CREATE POLICY "Admin update exercise images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'exercicios-imagens' AND public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "Admin delete exercise images" ON storage.objects;
CREATE POLICY "Admin delete exercise images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'exercicios-imagens' AND public.has_role(auth.uid(), 'admin'::app_role));