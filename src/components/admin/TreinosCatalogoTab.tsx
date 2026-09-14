import { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter,
} from "@/components/ui/sheet";
import { ListChecks, Pencil, Search } from "lucide-react";
import { toast } from "sonner";

export type TreinoCatAdmin = {
  id: string;
  nome: string;
  grupo_foco: string;
  nivel: string;
  duracao_estimada_min: number | null;
  descricao: string | null;
  ativo: boolean;
  sequencia_ordem: number | null;
  programa: string | null;
  objetivo: string | null;
  local: string | null;
  duracao_minutos: number | null;
};

const NIVEIS = ["Iniciante", "Intermediário", "Avançado"] as const;
const OBJETIVOS = [
  { v: "hipertrofia", label: "Hipertrofia" },
  { v: "emagrecimento", label: "Emagrecimento" },
  { v: "resistencia", label: "Resistência" },
  { v: "manutencao", label: "Manutenção" },
  { v: "mobilidade", label: "Mobilidade" },
] as const;
const LOCAIS = [
  { v: "casa", label: "Casa" },
  { v: "academia", label: "Academia" },
  { v: "ambos", label: "Ambos" },
] as const;

export function TreinosCatalogo() {
  const qc = useQueryClient();
  const { data: itens = [], isLoading } = useQuery({
    queryKey: ["admin_treinos_catalogo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos_catalogo").select("*").order("nome").limit(500);
      if (error) throw error;
      return (data ?? []) as TreinoCatAdmin[];
    },
  });

  const [busca, setBusca] = useState("");
  const [programa, setPrograma] = useState("todos");
  const [editing, setEditing] = useState<TreinoCatAdmin | null>(null);

  const programas = useMemo(() => {
    const s = new Set<string>();
    itens.forEach((i) => i.programa && s.add(i.programa));
    return Array.from(s).sort();
  }, [itens]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return itens.filter((i) => {
      if (q && !i.nome.toLowerCase().includes(q)) return false;
      if (programa !== "todos" && (i.programa ?? "") !== programa) return false;
      return true;
    });
  }, [itens, busca, programa]);

  const toggleAtivo = async (item: TreinoCatAdmin, novo: boolean) => {
    qc.setQueryData<TreinoCatAdmin[]>(["admin_treinos_catalogo"], (old) =>
      (old ?? []).map((i) => i.id === item.id ? { ...i, ativo: novo } : i));
    const { error } = await supabase.from("treinos_catalogo")
      .update({ ativo: novo }).eq("id", item.id);
    if (error) {
      toast.error("Falha ao atualizar: " + error.message);
      qc.invalidateQueries({ queryKey: ["admin_treinos_catalogo"] });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar treino…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="h-9 pl-8"
          />
        </div>
        <Select value={programa} onValueChange={setPrograma}>
          <SelectTrigger className="h-9 text-xs w-auto min-w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os programas</SelectItem>
            {programas.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="text-[10px] text-muted-foreground">
        {filtrados.length} de {itens.length} {isLoading && "• carregando…"}
      </div>

      <ul className="space-y-1.5">
        {filtrados.map((item) => (
          <li key={item.id} className="bg-card border border-border rounded-lg p-2 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{item.nome}</div>
              <div className="flex gap-1 mt-0.5 flex-wrap">
                {item.programa && <Badge variant="secondary" className="text-[10px] py-0 h-4">{item.programa}</Badge>}
                <Badge variant="outline" className="text-[10px] py-0 h-4">{item.nivel}</Badge>
                {item.objetivo && <Badge variant="outline" className="text-[10px] py-0 h-4">{item.objetivo}</Badge>}
                {item.local && <Badge variant="outline" className="text-[10px] py-0 h-4">{item.local}</Badge>}
                {(item.duracao_minutos ?? item.duracao_estimada_min) && (
                  <Badge variant="outline" className="text-[10px] py-0 h-4">
                    {item.duracao_minutos ?? item.duracao_estimada_min}min
                  </Badge>
                )}
              </div>
            </div>
            <Switch checked={item.ativo} onCheckedChange={(v) => toggleAtivo(item, v)} className="shrink-0" />
            <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setEditing(item)}>
              <Pencil className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>

      {filtrados.length === 0 && !isLoading && (
        <div className="text-center text-sm text-muted-foreground py-6">Nenhum treino encontrado.</div>
      )}

      <TreinoEditor
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          qc.invalidateQueries({ queryKey: ["admin_treinos_catalogo"] });
          qc.invalidateQueries({ queryKey: ["treinos_catalogo"] });
        }}
      />
    </div>
  );
}

function TreinoEditor({
  item, onClose, onSaved,
}: {
  item: TreinoCatAdmin | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Partial<TreinoCatAdmin>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (item) setForm({ ...item }); }, [item]);

  const set = <K extends keyof TreinoCatAdmin>(k: K, v: TreinoCatAdmin[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const salvar = async () => {
    if (!item) return;
    if (!form.nome?.trim()) { toast.error("Nome é obrigatório"); return; }
    setBusy(true);
    const { error } = await supabase.from("treinos_catalogo").update({
      nome: form.nome!.trim(),
      grupo_foco: form.grupo_foco?.trim() || item.grupo_foco,
      nivel: form.nivel || item.nivel,
      descricao: form.descricao || null,
      programa: form.programa?.trim() || null,
      objetivo: form.objetivo || null,
      local: form.local || null,
      duracao_minutos: form.duracao_minutos ?? null,
      sequencia_ordem: form.sequencia_ordem ?? null,
      ativo: form.ativo ?? true,
    }).eq("id", item.id);
    setBusy(false);
    if (error) toast.error("Erro: " + error.message);
    else { toast.success("Treino atualizado"); onSaved(); onClose(); }
  };

  return (
    <Sheet open={item !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ListChecks className="h-4 w-4" /> Editar treino
          </SheetTitle>
          <SheetDescription className="sr-only">Editor de treino pré-definido</SheetDescription>
        </SheetHeader>

        <div className="space-y-3 py-4">
          <div>
            <Label className="text-xs">Nome *</Label>
            <Input value={form.nome ?? ""} onChange={(e) => set("nome", e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Programa</Label>
            <Input
              value={form.programa ?? ""}
              onChange={(e) => set("programa", e.target.value)}
              placeholder="ex: Ganhar Músculo, Perder Peso…"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Nível</Label>
              <Select value={form.nivel ?? "Intermediário"} onValueChange={(v) => set("nivel", v)}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NIVEIS.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Objetivo</Label>
              <Select value={form.objetivo ?? ""} onValueChange={(v) => set("objetivo", v)}>
                <SelectTrigger className="h-9"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {OBJETIVOS.map((o) => <SelectItem key={o.v} value={o.v}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Local</Label>
              <Select value={form.local ?? ""} onValueChange={(v) => set("local", v)}>
                <SelectTrigger className="h-9"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {LOCAIS.map((l) => <SelectItem key={l.v} value={l.v}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Duração (min)</Label>
              <Input
                type="number"
                value={form.duracao_minutos ?? ""}
                onChange={(e) => set("duracao_minutos", e.target.value === "" ? null : Number(e.target.value))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Grupo foco</Label>
              <Input value={form.grupo_foco ?? ""} onChange={(e) => set("grupo_foco", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Ordem na sequência</Label>
              <Input
                type="number"
                value={form.sequencia_ordem ?? ""}
                onChange={(e) => set("sequencia_ordem", e.target.value === "" ? null : Number(e.target.value))}
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Descrição</Label>
            <Textarea value={form.descricao ?? ""} onChange={(e) => set("descricao", e.target.value)} rows={3} />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <Switch checked={form.ativo ?? true} onCheckedChange={(v) => set("ativo", v)} />
            Ativo
          </label>
        </div>

        <SheetFooter>
          <Button onClick={salvar} disabled={busy} className="w-full">
            {busy ? "Salvando…" : "Salvar"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
