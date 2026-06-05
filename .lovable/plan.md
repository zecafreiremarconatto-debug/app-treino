# Vincular exercícios ao catálogo — Opção 1 (match por prefixo)

Concordo em começar pela opção 1. É a menos invasiva: não muda nada na UI nem no catálogo, só roda uma query que tenta vincular os 51 exercícios "soltos" ao item mais provável do catálogo.

## Estratégia

Para cada exercício do usuário sem `catalogo_id`, procurar no catálogo entradas cujo nome normalizado **comece com** o nome normalizado do exercício do usuário (ex.: "supino reto" casa com "supino reto com barra", "supino reto com halteres", etc.).

Regras de desempate, em ordem:

1. **Match exato** (nome normalizado igual) — se existir, ganha sempre.
2. **Match único por prefixo** — se só houver 1 candidato, vincula.
3. **Match por prefixo com vários candidatos** — escolhe o de menor `ordem_listagem` (e desempata por nome) como "versão padrão".

A query roda em uma transação só, atualizando `exercicios.catalogo_id`.

## Passos

1. **Dry-run primeiro** (read-only): listar quantos exercícios seriam vinculados, e qual item do catálogo cada um receberia. Você revisa antes de aplicar.
2. **Aplicar** a atualização nos 51 exercícios sem catálogo.
3. **Conferir** o resultado (quantos vinculados, quantos restaram sem match).

## Se não der certo

- Os exercícios que continuarem sem `catalogo_id` (provavelmente os mais ambíguos ou sem correspondente claro) caem para a **opção 2** (mapeamento manual via lista) ou **opção 3** (adicionar entradas genéricas no catálogo).

## Detalhes técnicos

```sql
-- Dry-run: mostra o que seria vinculado
WITH candidatos AS (
  SELECT
    e.id            AS exercicio_id,
    e.nome          AS exercicio_nome,
    c.id            AS catalogo_id,
    c.nome          AS catalogo_nome,
    CASE
      WHEN normalizar_nome_exercicio(e.nome) = normalizar_nome_exercicio(c.nome) THEN 0
      ELSE 1
    END AS prioridade,
    c.ordem_listagem
  FROM exercicios e
  JOIN exercicios_catalogo c
    ON normalizar_nome_exercicio(c.nome) LIKE normalizar_nome_exercicio(e.nome) || '%'
  WHERE e.catalogo_id IS NULL
    AND c.ativo = true
),
escolhido AS (
  SELECT DISTINCT ON (exercicio_id)
    exercicio_id, exercicio_nome, catalogo_id, catalogo_nome
  FROM candidatos
  ORDER BY exercicio_id, prioridade, ordem_listagem, catalogo_nome
)
SELECT * FROM escolhido;
```

Depois da revisão, o `UPDATE` usa o mesmo CTE.
