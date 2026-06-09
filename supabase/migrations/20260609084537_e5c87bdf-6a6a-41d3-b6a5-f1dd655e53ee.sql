
ALTER TABLE public.exercicios_catalogo
  ADD COLUMN IF NOT EXISTS tipo_execucao text NOT NULL DEFAULT 'carga_reps'
  CHECK (tipo_execucao IN ('carga_reps','tempo','cardio'));

ALTER TABLE public.exercicios
  ADD COLUMN IF NOT EXISTS tipo_execucao text NOT NULL DEFAULT 'carga_reps'
  CHECK (tipo_execucao IN ('carga_reps','tempo','cardio'));

UPDATE public.exercicios_catalogo SET tipo_execucao = 'tempo' WHERE nome IN (
  'Prancha frontal','Prancha lateral','Prancha com toque no ombro',
  'Wall sit (agachamento isométrico)','Hollow hold','Vacuum abdominal',
  'Farmer''s walk','Suitcase carry','Dead bug','Bird dog',
  'Alongamento de peitoral na porta','Alongamento de posterior em pé','Alongamento de quadríceps em pé',
  'Cobra (alongamento de abdômen)','Pose criança (alongamento)','Pose do cachorro (downward dog)',
  'Pigeon pose','Foam roller (lombar)','Gato-camelo','Wall slide',
  '90/90 (mobilidade de quadril)','Mobilidade torácica (rotação)','Rotação de quadril','Círculos de braço',
  'Y, T, W (banco inclinado)'
);

UPDATE public.exercicios_catalogo SET tipo_execucao = 'cardio' WHERE nome IN (
  'Esteira caminhada','Esteira caminhada inclinada','Esteira corrida','Sprint na esteira',
  'Bike horizontal','Bike vertical','Bike spinning','Elíptico',
  'Escada (stepmill)','Subir escada (real)','Remo (rowing machine)','Pular corda'
);

UPDATE public.exercicios_catalogo SET tipo_esforco = 'aerobico'
  WHERE tipo_execucao = 'cardio' AND tipo_esforco <> 'aerobico';

INSERT INTO public.exercicios_catalogo
  (id, nome, grupo_muscular, grupo_secundario, nivel, equipamento,
   execucao, dicas, variacoes, termos_youtube, ativo, ordem_listagem,
   tipo_esforco, tipo_execucao)
VALUES
  ('caminhada-ar-livre','Caminhada ao ar livre','Cardio',NULL,'Iniciante',ARRAY['nenhum'],
   'Mantenha postura ereta, passada confortável e respiração ritmada.',
   'Use tênis adequado. Hidrate-se. Se possível, varie o terreno (subidas).',
   'Caminhada rápida / Power walking / Subida de ladeira',
   'caminhada ao ar livre como caminhar corretamente',
   true, 9000, 'aerobico', 'cardio'),
  ('corrida-ar-livre','Corrida ao ar livre','Cardio',NULL,'Intermediário',ARRAY['nenhum'],
   'Aterrisse com o mediopé, tronco levemente à frente, braços relaxados em 90°.',
   'Aqueça com caminhada 5 min. Aumente volume gradualmente (regra dos 10%).',
   'Trote leve / Corrida contínua / Tiros (intervalado)',
   'corrida ao ar livre técnica de corrida iniciante',
   true, 9001, 'aerobico', 'cardio')
ON CONFLICT (id) DO NOTHING;
