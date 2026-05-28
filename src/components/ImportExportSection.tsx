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
type RawPayload =
  | RawTreino[]
  | { treinos?: RawTreino[]; workouts?: RawTreino[]; pesagens?: RawPesagem[] };

function normalizeTreinos(payload: RawPayload): RawTreino[] {
  if (Array.isArray(payload)) return payload;
  return payload.treinos ?? payload.workouts ?? [];
}
function normalizePesagens(payload: RawPayload): RawPesagem[] {
  if (Array.isArray(payload)) return [];
  return payload.pesagens ?? [];
}
function varToString(v: RawExercicio["variacoes"]): string {
  if (Array.isArray(v)) return v.join(" / ");
  return v ?? "";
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

  const importar = async (file: File) => {
    setBusy(true);
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as RawPayload;
      const treinos = normalizeTreinos(payload);
      const pesagens = normalizePesagens(payload);

      let nTreinos = 0, nExs = 0, nPesagens = 0;

      // Insert treinos
      for (let i = 0; i < treinos.length; i++) {
        const t = treinos[i];
        const pos = t.posicao ?? i + 1;
        const { data: insT, error: tErr } = await supabase.from("treinos").insert({
          user_id: userId, posicao: pos, nome: t.nome ?? `Treino ${pos}`,
        }).select("id").single();
        if (tErr || !insT) {
          // If conflict, try with a fresh posicao at the end
          const { count } = await supabase.from("treinos").select("*", { count: "exact", head: true }).eq("user_id", userId);
          const fallback = (count ?? 0) + 1;
          const { data: insT2, error: tErr2 } = await supabase.from("treinos").insert({
            user_id: userId, posicao: fallback, nome: t.nome ?? `Treino ${fallback}`,
          }).select("id").single();
          if (tErr2 || !insT2) { toast.error(tErr2?.message ?? tErr?.message ?? "Erro"); continue; }
          nTreinos++;
          await insertExs(insT2.id, t.exercicios ?? t.exercises ?? []);
          continue;
        }
        nTreinos++;
        nExs += await insertExs(insT.id, t.exercicios ?? t.exercises ?? []);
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
          if (!error) nPesagens = rows.length;
        }
      }

      toast.success(`Importado: ${nTreinos} treinos, ${nExs} exercícios, ${nPesagens} pesagens`);
      qc.invalidateQueries({ queryKey: ["treinos", userId] });
      qc.invalidateQueries({ queryKey: ["pesagens", userId] });
    } catch (err) {
      toast.error("JSON inválido: " + (err as Error).message);
    }
    setBusy(false);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-xl font-display font-semibold mb-1">Importar / Exportar</h2>
      <p className="text-xs text-muted-foreground mb-4">
        Backup JSON com seus treinos, exercícios e pesagens.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={exportar} disabled={busy}>
          <Download className="h-4 w-4 mr-1" /> Exportar JSON
        </Button>
        <Button size="sm" onClick={() => fileRef.current?.click()} disabled={busy} className="font-semibold">
          <Upload className="h-4 w-4 mr-1" /> Importar JSON
        </Button>
        <input
          ref={fileRef} type="file" accept="application/json" className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importar(f);
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
