import { useMemo, useState, useRef, useEffect } from "react";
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
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dumbbell, ImageIcon, Pencil, Plus, Search, Copy, Upload, Trash2, X, Images,
} from "lucide-react";
import { toast } from "sonner";
import { BatchImageUpload } from "./BatchImageUpload";

type ExCat = {
  id: string;
  nome: string;
  grupo_muscular: string;
  grupo_secundario: string | null;
  nivel: string;
  equipamento: string[] | null;
  imagem_url: string | null;
  execucao: string | null;
  dicas: string | null;
  variacoes: string | null;
  termos_youtube: string | null;
  prompt_imagem: string | null;
  ativo: boolean;
  ordem_listagem: number;
  local: string | null;
};

const NIVEIS = ["Iniciante", "Intermediário", "Avançado"] as const;
const LOCAIS = [
  { v: "casa", label: "Casa" },
  { v: "academia", label: "Academia" },
  { v: "ambos", label: "Casa e academia" },
] as const;

export function CatalogoTab() {
  return (
    <Tabs defaultValue="exercicios" className="space-y-4">
      <TabsList className="grid w-full grid-cols-2 h-10 p-1 rounded-lg">
        <TabsTrigger value="exercicios" className="text-xs h-full rounded-md data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
          Exercícios
        </TabsTrigger>
        <TabsTrigger value="treinos" className="text-xs h-full rounded-md data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
          Treinos Pré-definidos
        </TabsTrigger>
      </TabsList>

      <TabsContent value="exercicios" className="mt-0">
        <ExerciciosCatalogo />
      </TabsContent>
      <TabsContent value="treinos" className="mt-0">
        <div className="bg-card border border-border rounded-xl p-6 text-center text-sm text-muted-foreground">
          Em construção — sub-tab Treinos Pré-definidos será adicionada em seguida.
        </div>
      </TabsContent>
    </Tabs>
  );
}

function ExerciciosCatalogo() {
  const qc = useQueryClient();
  const { data: itens = [], isLoading } = useQuery({
    queryKey: ["admin_exercicios_catalogo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercicios_catalogo")
        .select("*")
        .order("grupo_muscular")
        .order("ordem_listagem")
        .order("nome")
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as ExCat[];
    },
  });

  const [busca, setBusca] = useState("");
  const [grupo, setGrupo] = useState("todos");
  const [nivel, setNivel] = useState("todos");
  const [semImagem, setSemImagem] = useState(false);
  const [editing, setEditing] = useState<ExCat | "new" | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [limit, setLimit] = useState(60);

  const grupos = useMemo(() => {
    const s = new Set<string>();
    itens.forEach((i) => i.grupo_muscular && s.add(i.grupo_muscular));
    return Array.from(s).sort();
  }, [itens]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return itens.filter((i) => {
      if (q && !i.nome.toLowerCase().includes(q)) return false;
      if (grupo !== "todos" && i.grupo_muscular !== grupo) return false;
      if (nivel !== "todos" && i.nivel !== nivel) return false;
      if (semImagem && i.imagem_url) return false;
      return true;
    });
  }, [itens, busca, grupo, nivel, semImagem]);

  const visiveis = filtrados.slice(0, limit);

  useEffect(() => { setLimit(60); }, [busca, grupo, nivel, semImagem]);

  const toggleAtivo = async (item: ExCat, novo: boolean) => {
    qc.setQueryData<ExCat[]>(["admin_exercicios_catalogo"], (old) =>
      (old ?? []).map((i) => i.id === item.id ? { ...i, ativo: novo } : i));
    const { error } = await supabase
      .from("exercicios_catalogo")
      .update({ ativo: novo })
      .eq("id", item.id);
    if (error) {
      toast.error("Falha ao atualizar: " + error.message);
      qc.invalidateQueries({ queryKey: ["admin_exercicios_catalogo"] });
    }
  };

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur -mx-1 px-1 py-2 space-y-2 border-b border-border">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome…"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="h-9 pl-8"
            />
          </div>
          <Button size="sm" variant="outline" className="h-9 shrink-0" onClick={() => setBatchOpen(true)}>
            <Images className="h-4 w-4 mr-1" /> Lote
          </Button>
          <Button size="sm" className="h-9 shrink-0" onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4 mr-1" /> Novo
          </Button>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={grupo} onValueChange={setGrupo}>
            <SelectTrigger className="h-8 text-xs w-auto min-w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os grupos</SelectItem>
              {grupos.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={nivel} onValueChange={setNivel}>
            <SelectTrigger className="h-8 text-xs w-auto min-w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos níveis</SelectItem>
              {NIVEIS.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-xs bg-card border border-border rounded-md px-2 h-8">
            <Switch checked={semImagem} onCheckedChange={setSemImagem} />
            Sem imagem
          </label>
        </div>
        <div className="text-[10px] text-muted-foreground">
          {filtrados.length} de {itens.length} {isLoading && "• carregando…"}
        </div>
      </div>

      <ul className="space-y-1.5">
        {visiveis.map((item) => (
          <li
            key={item.id}
            className="bg-card border border-border rounded-lg p-2 flex items-center gap-2"
          >
            <div className="h-10 w-10 rounded-md bg-muted shrink-0 overflow-hidden flex items-center justify-center">
              {item.imagem_url ? (
                <img src={item.imagem_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{item.nome}</div>
              <div className="flex gap-1 mt-0.5 flex-wrap">
                <Badge variant="secondary" className="text-[10px] py-0 h-4">{item.grupo_muscular}</Badge>
                <Badge variant="outline" className="text-[10px] py-0 h-4">{item.nivel}</Badge>
              </div>
            </div>
            <Switch
              checked={item.ativo}
              onCheckedChange={(v) => toggleAtivo(item, v)}
              className="shrink-0"
            />
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0"
              onClick={() => setEditing(item)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>

      {filtrados.length > limit && (
        <Button variant="outline" className="w-full" onClick={() => setLimit((l) => l + 60)}>
          Mostrar mais ({filtrados.length - limit} restantes)
        </Button>
      )}

      {filtrados.length === 0 && !isLoading && (
        <div className="text-center text-sm text-muted-foreground py-6">Nenhum exercício encontrado.</div>
      )}

      <ExercicioEditor
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={() => qc.invalidateQueries({ queryKey: ["admin_exercicios_catalogo"] })}
      />

      <BatchImageUpload
        open={batchOpen}
        onOpenChange={setBatchOpen}
        onComplete={() => qc.invalidateQueries({ queryKey: ["admin_exercicios_catalogo"] })}
      />
    </div>
  );
}

function slugify(s: string) {
  return s.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function ExercicioEditor({
  item, onClose, onSaved,
}: {
  item: ExCat | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = item === "new";
  const open = item !== null;
  const [form, setForm] = useState<Partial<ExCat>>({});
  const [equipInput, setEquipInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (item && item !== "new") {
      setForm({ ...item, equipamento: item.equipamento ?? [] });
    } else if (item === "new") {
      setForm({
        id: "", nome: "", grupo_muscular: "", grupo_secundario: null,
        nivel: "Iniciante", equipamento: [], imagem_url: null,
        execucao: "", dicas: "", variacoes: "", termos_youtube: "",
        prompt_imagem: "", ativo: true, ordem_listagem: 0, local: "academia",
      });
    }
    setEquipInput("");
  }, [item]);

  const set = <K extends keyof ExCat>(k: K, v: ExCat[K]) => setForm((f) => ({ ...f, [k]: v }));

  const addEquip = () => {
    const v = equipInput.trim();
    if (!v) return;
    const atual = form.equipamento ?? [];
    if (!atual.includes(v)) set("equipamento", [...atual, v]);
    setEquipInput("");
  };
  const removeEquip = (e: string) => set("equipamento", (form.equipamento ?? []).filter((x) => x !== e));

  const handleUpload = async (file: File) => {
    if (!file) return;
    const baseId = isNew ? (form.id?.trim() || slugify(form.nome ?? "novo")) : (form.id as string);
    if (!baseId) {
      toast.error("Defina um ID/nome antes de subir a imagem");
      return;
    }
    setUploading(true);
    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${baseId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("exercicios-imagens")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      toast.error("Upload falhou: " + upErr.message);
      setUploading(false);
      return;
    }
    const { data: pub } = supabase.storage.from("exercicios-imagens").getPublicUrl(path);
    set("imagem_url", pub.publicUrl);
    setUploading(false);
    toast.success("Imagem enviada");
  };

  const salvar = async () => {
    if (!form.nome?.trim() || !form.grupo_muscular?.trim() || !form.nivel) {
      toast.error("Nome, grupo muscular e nível são obrigatórios");
      return;
    }
    setBusy(true);
    const payload = {
      nome: form.nome!.trim(),
      grupo_muscular: form.grupo_muscular!.trim(),
      grupo_secundario: form.grupo_secundario?.trim() || null,
      nivel: form.nivel!,
      equipamento: form.equipamento ?? [],
      execucao: form.execucao || null,
      dicas: form.dicas || null,
      variacoes: form.variacoes || null,
      termos_youtube: form.termos_youtube || null,
      prompt_imagem: form.prompt_imagem || null,
      imagem_url: form.imagem_url || null,
      ativo: form.ativo ?? true,
      ordem_listagem: form.ordem_listagem ?? 0,
      local: form.local ?? "academia",
    };
    let error;
    if (isNew) {
      const id = form.id?.trim() || slugify(form.nome!);
      ({ error } = await supabase.from("exercicios_catalogo").insert({ id, ...payload }));
    } else {
      ({ error } = await supabase.from("exercicios_catalogo")
        .update(payload).eq("id", form.id as string));
    }
    setBusy(false);
    if (error) toast.error("Erro: " + error.message);
    else {
      toast.success(isNew ? "Exercício criado" : "Exercício atualizado");
      onSaved();
      onClose();
    }
  };

  const excluir = async () => {
    if (isNew || !form.id) return;
    setBusy(true);
    const { error } = await supabase.from("exercicios_catalogo").delete().eq("id", form.id);
    setBusy(false);
    if (error) toast.error("Erro: " + error.message);
    else { toast.success("Excluído"); onSaved(); onClose(); }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4" />
            {isNew ? "Novo exercício" : "Editar exercício"}
          </SheetTitle>
          <SheetDescription className="sr-only">Editor de exercício do catálogo</SheetDescription>
        </SheetHeader>

        <div className="space-y-3 py-4">
          {isNew && (
            <div>
              <Label className="text-xs">ID (opcional, será gerado a partir do nome)</Label>
              <Input value={form.id ?? ""} onChange={(e) => set("id", e.target.value)} placeholder="ex: supino_reto_barra" />
            </div>
          )}
          <div>
            <Label className="text-xs">Nome *</Label>
            <Input value={form.nome ?? ""} onChange={(e) => set("nome", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Grupo muscular *</Label>
              <Input value={form.grupo_muscular ?? ""} onChange={(e) => set("grupo_muscular", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Grupo secundário</Label>
              <Input value={form.grupo_secundario ?? ""} onChange={(e) => set("grupo_secundario", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Nível *</Label>
              <Select value={form.nivel ?? "Iniciante"} onValueChange={(v) => set("nivel", v)}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NIVEIS.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Local</Label>
              <Select value={form.local ?? "academia"} onValueChange={(v) => set("local", v)}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LOCAIS.map((l) => <SelectItem key={l.v} value={l.v}>{l.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Ordem</Label>
              <Input type="number" value={form.ordem_listagem ?? 0} onChange={(e) => set("ordem_listagem", Number(e.target.value) || 0)} />
            </div>
          </div>

          <div>
            <Label className="text-xs">Equipamento</Label>
            <div className="flex gap-1 flex-wrap mt-1 mb-2">
              {(form.equipamento ?? []).map((e) => (
                <Badge key={e} variant="secondary" className="gap-1">
                  {e}
                  <button onClick={() => removeEquip(e)} className="hover:text-destructive">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-1">
              <Input
                value={equipInput}
                onChange={(e) => setEquipInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addEquip(); } }}
                placeholder="ex: Barra, Halteres…"
                className="h-8 text-xs"
              />
              <Button size="sm" variant="outline" onClick={addEquip}>Add</Button>
            </div>
          </div>

          <div>
            <Label className="text-xs">Execução</Label>
            <Textarea value={form.execucao ?? ""} onChange={(e) => set("execucao", e.target.value)} rows={3} />
          </div>
          <div>
            <Label className="text-xs">Dicas</Label>
            <Textarea value={form.dicas ?? ""} onChange={(e) => set("dicas", e.target.value)} rows={2} />
          </div>
          <div>
            <Label className="text-xs">Variações</Label>
            <Input value={form.variacoes ?? ""} onChange={(e) => set("variacoes", e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Termos YouTube</Label>
            <Input value={form.termos_youtube ?? ""} onChange={(e) => set("termos_youtube", e.target.value)} placeholder="ex: supino reto barra execução" />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label className="text-xs">Prompt de imagem</Label>
              <Button
                size="sm" variant="ghost" className="h-6 text-xs"
                onClick={() => {
                  navigator.clipboard.writeText(form.prompt_imagem ?? "");
                  toast.success("Copiado");
                }}
              >
                <Copy className="h-3 w-3 mr-1" /> Copiar
              </Button>
            </div>
            <Textarea
              value={form.prompt_imagem ?? ""}
              onChange={(e) => set("prompt_imagem", e.target.value)}
              rows={5}
              className="font-mono text-xs"
            />
          </div>

          <div>
            <Label className="text-xs">Imagem</Label>
            <div className="flex items-center gap-2 mt-1">
              <div className="h-16 w-16 rounded-md bg-muted overflow-hidden flex items-center justify-center shrink-0">
                {form.imagem_url
                  ? <img src={form.imagem_url} alt="" className="h-full w-full object-cover" />
                  : <ImageIcon className="h-5 w-5 text-muted-foreground" />}
              </div>
              <input
                ref={fileRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
              />
              <Button
                size="sm" variant="outline" disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-3 w-3 mr-1" />
                {uploading ? "Enviando…" : "Upload"}
              </Button>
              {form.imagem_url && (
                <Button size="sm" variant="ghost" onClick={() => set("imagem_url", null)}>
                  Remover
                </Button>
              )}
            </div>
            {form.imagem_url && (
              <Input
                value={form.imagem_url}
                onChange={(e) => set("imagem_url", e.target.value)}
                className="mt-2 text-xs font-mono"
              />
            )}
          </div>

          <div className="flex items-center justify-between bg-muted/40 rounded-md px-3 py-2">
            <Label className="text-xs">Ativo</Label>
            <Switch checked={form.ativo ?? true} onCheckedChange={(v) => set("ativo", v)} />
          </div>
        </div>

        <SheetFooter className="flex-row gap-2 sm:justify-between">
          {!isNew ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={busy}>
                  <Trash2 className="h-3 w-3 mr-1" /> Excluir
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir exercício?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação não pode ser desfeita. O exercício "{form.nome}" será removido permanentemente do catálogo.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={excluir} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : <div />}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
            <Button size="sm" onClick={salvar} disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
