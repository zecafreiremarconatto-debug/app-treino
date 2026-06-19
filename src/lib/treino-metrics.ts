// Cálculo de métricas de uma sessão de treino (duração, aeróbico/anaeróbico,
// descanso e calorias estimadas via MET).

export type TipoEsforco = "aerobico" | "anaerobico";
export type TipoExecucao = "carga_reps" | "tempo" | "cardio";

export type SerieFinalizada = {
  exercicio_id: string;
  ordem: number;
  tipo_esforco: TipoEsforco;
  tipo_execucao?: TipoExecucao;
  reps?: number | null; // segundos p/ "tempo"; minutos p/ "cardio"
  feito_em: string; // ISO
};

export type MetricasSessao = {
  duracao_segundos: number;
  tempo_aerobico_seg: number;
  tempo_anaerobico_seg: number;
  descanso_medio_seg: number;
  calorias_estimadas: number;
  descansos_entre_series_seg: number[]; // por exercício consecutivo
  por_exercicio: Map<
    string,
    {
      tempo_ativo_seg: number;
      descanso_medio_seg: number | null;
      n_series: number;
    }
  >;
};

const MET = {
  aerobico: 7.0,
  anaerobico: 5.0,
  descanso: 1.5,
};

export function calcularMetricas(
  series: SerieFinalizada[],
  iniciadoEm: Date,
  finalizadoEm: Date,
  pesoKg: number,
): MetricasSessao {
  const duracao = Math.max(0, Math.round((finalizadoEm.getTime() - iniciadoEm.getTime()) / 1000));

  // Agrupar por exercício, ordenado por feito_em
  const porEx = new Map<string, SerieFinalizada[]>();
  for (const s of series) {
    if (!s.feito_em) continue;
    const arr = porEx.get(s.exercicio_id) ?? [];
    arr.push(s);
    porEx.set(s.exercicio_id, arr);
  }
  porEx.forEach((arr) =>
    arr.sort((a, b) => new Date(a.feito_em).getTime() - new Date(b.feito_em).getTime()),
  );

  // Blocos ativos por exercício (primeira→última série feita)
  type Bloco = {
    ordem: number;
    inicio: number;
    fim: number;
    tipo: TipoEsforco;
    exercicio_id: string;
  };
  const blocos: Bloco[] = [];
  const porExercicioStats: MetricasSessao["por_exercicio"] = new Map();

  type BlocoExt = Bloco & { duracaoSeg: number };
  const blocosExt: BlocoExt[] = [];

  porEx.forEach((arr, exId) => {
    if (arr.length === 0) return;
    const inicio = new Date(arr[0].feito_em).getTime();
    const fim = new Date(arr[arr.length - 1].feito_em).getTime();
    const tipo = arr[0].tipo_esforco;
    const tipoExec = arr[0].tipo_execucao ?? "carga_reps";

    // Duração ativa por tipo de execução
    let duracaoSeg: number;
    if (tipoExec === "cardio") {
      // reps = minutos
      duracaoSeg = arr.reduce((acc, s) => acc + (s.reps ? s.reps * 60 : 0), 0);
    } else if (tipoExec === "tempo") {
      // reps = segundos
      duracaoSeg = arr.reduce((acc, s) => acc + (s.reps ?? 0), 0);
    } else {
      // carga_reps: usa janela entre 1ª e última série; se 1 série, estima 30s
      const janela = Math.max(0, (fim - inicio) / 1000);
      duracaoSeg = janela > 0 ? janela : arr.length * 30;
    }

    blocos.push({ ordem: arr[0].ordem, inicio, fim, tipo, exercicio_id: exId });
    blocosExt.push({ ordem: arr[0].ordem, inicio, fim, tipo, exercicio_id: exId, duracaoSeg });

    // Descanso médio entre séries do mesmo exercício
    const intervalos: number[] = [];
    for (let i = 1; i < arr.length; i++) {
      const dt = (new Date(arr[i].feito_em).getTime() - new Date(arr[i - 1].feito_em).getTime()) / 1000;
      if (dt > 0) intervalos.push(dt);
    }
    porExercicioStats.set(exId, {
      tempo_ativo_seg: Math.round(duracaoSeg),
      descanso_medio_seg: intervalos.length > 0 ? Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length) : null,
      n_series: arr.length,
    });
  });

  blocos.sort((a, b) => a.inicio - b.inicio);

  let tempoAerobico = 0;
  let tempoAnaerobico = 0;
  for (const b of blocosExt) {
    if (b.tipo === "aerobico") tempoAerobico += b.duracaoSeg;
    else tempoAnaerobico += b.duracaoSeg;
  }
  tempoAerobico = Math.round(tempoAerobico);
  tempoAnaerobico = Math.round(tempoAnaerobico);

  // Descansos: entre séries (todos exercícios) + entre exercícios consecutivos
  const todosDescansos: number[] = [];
  porExercicioStats.forEach((st) => {
    if (st.descanso_medio_seg != null && st.n_series > 1) {
      // adiciona n-1 amostras com o valor médio (proxy)
      for (let i = 0; i < st.n_series - 1; i++) todosDescansos.push(st.descanso_medio_seg);
    }
  });
  for (let i = 1; i < blocos.length; i++) {
    const dt = (blocos[i].inicio - blocos[i - 1].fim) / 1000;
    if (dt > 0) todosDescansos.push(dt);
  }
  const descansoMedio = todosDescansos.length > 0
    ? Math.round(todosDescansos.reduce((a, b) => a + b, 0) / todosDescansos.length)
    : 0;

  // Calorias: bloco ativo usa MET do tipo; resto da duração = descanso
  const tempoAtivo = tempoAerobico + tempoAnaerobico;
  const tempoDescanso = Math.max(0, duracao - tempoAtivo);
  const horas = (s: number) => s / 3600;
  const calorias = Math.round(
    MET.aerobico * pesoKg * horas(tempoAerobico) +
      MET.anaerobico * pesoKg * horas(tempoAnaerobico) +
      MET.descanso * pesoKg * horas(tempoDescanso),
  );

  return {
    duracao_segundos: duracao,
    tempo_aerobico_seg: tempoAerobico,
    tempo_anaerobico_seg: tempoAnaerobico,
    descanso_medio_seg: descansoMedio,
    calorias_estimadas: calorias,
    descansos_entre_series_seg: todosDescansos,
    por_exercicio: porExercicioStats,
  };
}

export function formatarDuracao(segundos: number): string {
  if (!segundos || segundos < 0) return "0:00";
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatarDuracaoCurta(segundos: number): string {
  if (!segundos || segundos < 0) return "—";
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  if (h > 0) return `${h}h${m > 0 ? ` ${m}min` : ""}`;
  if (m > 0) return `${m}min`;
  return `${segundos}s`;
}
