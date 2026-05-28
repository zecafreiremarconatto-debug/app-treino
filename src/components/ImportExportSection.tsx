import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";

type RawExercicio = {
  nome?: string; series?: number | string; reps?: string | number;
  variacoes?: string | string[];
};
type RawTreino = { nome?: string; posicao?: number; exercicios?: RawExercicio[]; exercises?: RawExercicio[] };
type RawPesagem = {
  data?: string; peso?: number; gordura?: number | null; musculo?: number | null;
  agua?: number | null; visceral?: number | null; cintura?: number | null;
  tmb?: number | null; idade_metabolica?: number | null;
};

type RawSerie = { carga?: string | number; reps?: string | number; feito?: boolean };
type RawSessaoExercicio = { variacao?: string; notas?: string; series?: RawSerie[] };
type RawSessao = {
  id?: number | string;
  treino?: number;
  nome?: string;
  data?: string;
  timestamp?: string;
  exercicios?: Record<string, RawSessaoExercicio>;
};
type RawSessoesPayload = { fonte?: string; sessoes?: RawSessao[] };

type RawPayload =
  | RawTreino[]
  | { treinos?: RawTreino[]; workouts?: RawTreino[]; pesagens?: RawPesagem[] }
  | RawSessoesPayload;

function isSessoesPayload(p: unknown): p is RawSessoesPayload {
  if (!p || typeof p !== "object" || Array.isArray(p)) return false;
  const obj = p as RawSessoesPayload;
  return Array.isArray(obj.sessoes) || obj.fonte === "com_treino_mobile";
}
function normalizeTreinos(payload: RawPayload): RawTreino[] {
  if (Array.isArray(payload)) return payload;
  if (isSessoesPayload(payload)) return [];
  return payload.treinos ?? payload.workouts ?? [];
}
function normalizePesagens(payload: RawPayload): RawPesagem[] {
  if (Array.isArray(payload) || isSessoesPayload(payload)) return [];
  return payload.pesagens ?? [];
}
function varToString(v: RawExercicio["variacoes"]): string {
  if (Array.isArray(v)) return v.join(" / ");
  return v ?? "";
}
function parseOrdem(key: string): number {
  const m = key.match(/e(\d+)/i);
  return m ? parseInt(m[1], 10) : 0;
}

export function ImportExportSection({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const exportar = async () => {
    setBusy(true);
    const [{ data: treinos }, { data: exercicios }, { data: pesagens }] = await Promise.all([
      supabase.from("treinos").select("*").eq("user_id", userId).order("posicao"),
      supabase.from("exercicios").select("*").eq("user_id", userId).order("ordem"),
      supabase.from("pesagens").select("*").eq("user_id", userId).order("data"),
    ]);
    const payload = {
      treinos: (treinos ?? []).map((t) => ({
        posicao: t.posicao, nome: t.nome,
        exercicios: (exercicios ?? []).filter((e) => e.treino_id === t.id).map((e) => ({
          nome: e.nome, series: e.series, reps: e.reps, variacoes: e.variacoes,
        })),
      })),
      pesagens: pesagens ?? [],
      exportado_em: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `treino-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(url);
    setBusy(false);
    toast.success("Exportado");
  };

  async function importarSessoes(payload: RawSessoesPayload) {
    let nSessoes = 0, nSeries = 0;
    const sessoes = payload.sessoes ?? [];
    for (const s of sessoes) {
      if (!s.id || !s.data) continue;
      const sessaoId = typeof s.id === "string" ? parseInt(s.id, 10) : s.id;
      const { error: sErr } = await supabase.from("sessoes").upsert({
        id: sessaoId,
        user_id: userId,
        treino_id: null,
        treino_posicao: s.treino ?? null,
        nome: s.nome ?? null,
        data: s.data,
        criado_em: s.timestamp ?? new Date().toISOString(),
      }, { onConflict: "id" });
      if (sErr) { toast.error(`Sessão ${sessaoId}: ${sErr.message}`); continue; }
      nSessoes++;

      // Clear existing series for idempotent re-import
      await supabase.from("sessao_series").delete().eq("sessao_id", sessaoId).eq("user_id", userId);

      const exsEntries = Object.entries(s.exercicios ?? {});
      const rows: Array<{
        user_id: string; sessao_id: number; exercicio_ordem: number;
        exercicio_nome: string; variacao: string; notas: string;
        serie_num: number; carga: number | null; reps: number | null; feito: boolean;
      }> = [];
      for (const [key, ex] of exsEntries) {
        const ordem = parseOrdem(key);
        const nome = (ex.variacao && ex.variacao.trim()) ? ex.variacao.trim() : key;
        const series = ex.series ?? [];
        series.forEach((serie, idx) => {
          rows.push({
            user_id: userId,
            sessao_id: sessaoId,
            exercicio_ordem: ordem,
            exercicio_nome: nome,
            variacao: ex.variacao ?? "",
            notas: ex.notas ?? "",
            serie_num: idx + 1,
            carga: serie.carga != null && serie.carga !== "" ? Number(serie.carga) : null,
            reps: serie.reps != null && serie.reps !== "" ? parseInt(String(serie.reps), 10) : null,
            feito: !!serie.feito,
          });
        });
      }
      if (rows.length > 0) {
        const { error: srErr } = await supabase.from("sessao_series").insert(rows);
        if (srErr) { toast.error(`Séries da sessão ${sessaoId}: ${srErr.message}`); continue; }
        nSeries += rows.length;
      }
    }
    return { nSessoes, nSeries };
  }

  const importar = async (files: File[]) => {
    setBusy(true);
    let totSessoes = 0, totSeries = 0, totTreinos = 0, totExs = 0, totPesagens = 0;
    const erros: string[] = [];

    for (const file of files) {
      try {
        const text = await file.text();
        const payload = JSON.parse(text) as RawPayload;

        if (isSessoesPayload(payload)) {
          const { nSessoes, nSeries } = await importarSessoes(payload);
          totSessoes += nSessoes; totSeries += nSeries;
          continue;
        }

        const treinos = normalizeTreinos(payload);
        const pesagens = normalizePesagens(payload);

        for (let i = 0; i < treinos.length; i++) {
          const t = treinos[i];
          const pos = t.posicao ?? i + 1;
          const { data: insT, error: tErr } = await supabase.from("treinos").insert({
            user_id: userId, posicao: pos, nome: t.nome ?? `Treino ${pos}`,
          }).select("id").single();
          if (tErr || !insT) {
            const { count } = await supabase.from("treinos").select("*", { count: "exact", head: true }).eq("user_id", userId);
            const fallback = (count ?? 0) + 1;
            const { data: insT2, error: tErr2 } = await supabase.from("treinos").insert({
              user_id: userId, posicao: fallback, nome: t.nome ?? `Treino ${fallback}`,
            }).select("id").single();
            if (tErr2 || !insT2) { erros.push(file.name); continue; }
            totTreinos++;
            totExs += await insertExs(insT2.id, t.exercicios ?? t.exercises ?? []);
            continue;
          }
          totTreinos++;
          totExs += await insertExs(insT.id, t.exercicios ?? t.exercises ?? []);
        }

        if (pesagens.length > 0) {
          const rows = pesagens
            .filter((p) => p.data && p.peso != null)
            .map((p) => ({
              user_id: userId, data: p.data!, peso: Number(p.peso),
              gordura: p.gordura ?? null, musculo: p.musculo ?? null, agua: p.agua ?? null,
              visceral: p.visceral ?? null, cintura: p.cintura ?? null,
              tmb: p.tmb ?? null, idade_metabolica: p.idade_metabolica ?? null,
            }));
          if (rows.length > 0) {
            const { error } = await supabase.from("pesagens").insert(rows);
            if (!error) totPesagens += rows.length;
          }
        }
      } catch (err) {
        erros.push(`${file.name} (${(err as Error).message})`);
      }
    }

    async function insertExs(treinoId: string, exs: RawExercicio[]) {
      if (!exs || exs.length === 0) return 0;
      const rows = exs.map((e, idx) => ({
        user_id: userId, treino_id: treinoId, ordem: idx + 1,
        nome: e.nome ?? `Exercício ${idx + 1}`,
        series: typeof e.series === "number" ? e.series : parseInt(String(e.series ?? "3")) || 3,
        reps: String(e.reps ?? "8-10"),
        variacoes: varToString(e.variacoes),
      }));
      const { error } = await supabase.from("exercicios").insert(rows);
      if (error) { toast.error(error.message); return 0; }
      return rows.length;
    }

    const partes: string[] = [];
    if (totSessoes) partes.push(`${totSessoes} sessões`);
    if (totSeries) partes.push(`${totSeries} séries`);
    if (totTreinos) partes.push(`${totTreinos} treinos`);
    if (totExs) partes.push(`${totExs} exercícios`);
    if (totPesagens) partes.push(`${totPesagens} pesagens`);
    if (partes.length === 0) {
      toast.error("Nenhum dado importado" + (erros.length ? ` — falhas: ${erros.join(", ")}` : ""));
    } else {
      toast.success(`Importado: ${partes.join(", ")}` + (erros.length ? ` (falhas: ${erros.join(", ")})` : ""));
    }
    qc.invalidateQueries({ queryKey: ["treinos", userId] });
    qc.invalidateQueries({ queryKey: ["pesagens", userId] });
    qc.invalidateQueries({ queryKey: ["sessoes", userId] });
    qc.invalidateQueries({ queryKey: ["sessao_series", userId] });
    setBusy(false);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-xl font-display font-semibold mb-1">Importar / Exportar</h2>
      <p className="text-xs text-muted-foreground mb-4">
        Backup JSON com treinos, exercícios, pesagens e sessões já realizadas. Você pode selecionar vários arquivos de uma vez.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={exportar} disabled={busy}>
          <Download className="h-4 w-4 mr-1" /> Exportar JSON
        </Button>
        <Button size="sm" onClick={() => fileRef.current?.click()} disabled={busy} className="font-semibold">
          <Upload className="h-4 w-4 mr-1" /> Importar JSON
        </Button>
        <input
          ref={fileRef} type="file" accept="application/json" multiple className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length > 0) importar(files);
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
