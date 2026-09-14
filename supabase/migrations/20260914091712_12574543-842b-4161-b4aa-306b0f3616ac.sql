-- Adiciona coluna local com valores possíveis: 'casa', 'academia', 'ambos'
ALTER TABLE exercicios_catalogo
ADD COLUMN IF NOT EXISTS local TEXT DEFAULT 'academia'
CHECK (local IN ('casa', 'academia', 'ambos'));

-- Marca como CASA (só peso corporal ou objetos simples: cadeira, parede, chão, escada, barra fixa)
UPDATE exercicios_catalogo SET local = 'casa' WHERE id IN (
  -- Peito (flexões e variações)
  'peito_009', 'peito_015', 'peito_017', 'peito_018',
  -- Costas (barra fixa e remada invertida)
  'costas_008', 'costas_016',
  -- Pernas anteriores (peso corporal)
  'pernas_quadriceps_007', 'pernas_quadriceps_011', 'pernas_quadriceps_012',
  'pernas_quadriceps_014', 'pernas_quadriceps_017', 'pernas_quadriceps_019',
  -- Glúteo (no chão)
  'pernas_gluteo_001', 'pernas_gluteo_004', 'pernas_gluteo_005',
  'pernas_gluteo_008', 'pernas_gluteo_009', 'pernas_gluteo_010', 'pernas_gluteo_011',
  -- Panturrilha (usa escada)
  'pernas_outros_panturrilha_adutor_003', 'pernas_outros_panturrilha_adutor_006',
  -- Ombro (calistenia)
  'ombro_014', 'ombro_018',
  -- Tríceps (mergulho no banco, flexão diamante)
  'triceps_004', 'triceps_012',
  -- Core / abdômen (todos que são no chão)
  'core_abdomen_001', 'core_abdomen_002', 'core_abdomen_003', 'core_abdomen_004',
  'core_abdomen_005', 'core_abdomen_006', 'core_abdomen_007', 'core_abdomen_008',
  'core_abdomen_009', 'core_abdomen_010', 'core_abdomen_012', 'core_abdomen_013',
  'core_abdomen_015', 'core_abdomen_016', 'core_abdomen_019', 'core_abdomen_020',
  -- Funcional / HIIT (todos que não precisam de equipamento)
  'funcional_hiit_001', 'funcional_hiit_002', 'funcional_hiit_003', 'funcional_hiit_004',
  'funcional_hiit_005', 'funcional_hiit_011', 'funcional_hiit_012', 'funcional_hiit_013',
  -- Mobilidade / alongamento (todos)
  'mobilidade_alongamento_001', 'mobilidade_alongamento_002', 'mobilidade_alongamento_003',
  'mobilidade_alongamento_004', 'mobilidade_alongamento_005', 'mobilidade_alongamento_006',
  'mobilidade_alongamento_007', 'mobilidade_alongamento_008', 'mobilidade_alongamento_009',
  'mobilidade_alongamento_010', 'mobilidade_alongamento_011', 'mobilidade_alongamento_012',
  'mobilidade_alongamento_013', 'mobilidade_alongamento_014', 'mobilidade_alongamento_015',
  -- Cardio (subir escada real)
  'cardio_010'
);

-- Marca como AMBOS (dá pra fazer com halter leve em casa OU máquina na academia)
UPDATE exercicios_catalogo SET local = 'ambos' WHERE id IN (
  'peito_002', 'peito_006', 'peito_010', 'peito_011',
  'ombro_003', 'ombro_004', 'ombro_005', 'ombro_010',
  'biceps_002', 'biceps_003', 'biceps_009',
  'triceps_006', 'triceps_008',
  'pernas_quadriceps_002', 'pernas_posterior_002',
  'core_abdomen_017', 'core_abdomen_018'
);