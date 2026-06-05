import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Upload, X, Check, Loader2, ImagePlus, AlertCircle, ChevronsUpDown, Trash2,
} from "lucide-react";
import { toast } from "sonner";

type CatItem = { id: string; nome: string; grupo_muscular: string };

type Status = "idle" | "uploading" | "success" | "error";

type Slot = {
  key: string;
  file: File;
  previewUrl: string;
  ext: string;
  exercicioId: string | null;
  status: Status;
  errorMsg?: string;
};

const ALLOWED = ["png", "jpg", "jpeg", "webp", "gif"];

export function BatchImageUpload({
  open, onOpenChange, onComplete,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onComplete: () => void;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [orderText, setOrderText] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const { data: catalogo = [] } = useQuery({
    queryKey: ["admin_exercicios_catalogo_min"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercicios_catalogo")
        .select("id,nome,grupo_muscular")
        .order("nome")
        .limit(2000);
      if (error) throw error;
      return (data ?? []) as CatItem[];
    },
  });

  const catalogoMap = useMemo(() => {
    const m = new Map<string, CatItem>();
    catalogo.forEach((c) => m.set(c.id, c));
    return m;
  }, [catalogo]);

  // revoke object URLs on close
  useEffect(() => {
    if (!open) {
      slots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setSlots([]);
      setOrderText("");
      setDone(0);
      setSending(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const addFiles = useCallback((files: FileList | File[]) => {
    const arr = Array.from(files);
    const novos: Slot[] = [];
    for (const file of arr) {
      const parts = file.name.split(".");
      const ext = (parts.pop() ?? "").toLowerCase();
      if (!ALLOWED.includes(ext)) continue;
      const baseName = parts.join(".");
      const auto = catalogoMap.has(baseName) ? baseName : null;
      novos.push({
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        ext,
        exercicioId: auto,
        status: "idle",
      });
    }
    if (novos.length === 0) {
      toast.error("Nenhuma imagem válida (PNG, JPG, JPEG, WEBP, GIF)");
      return;
    }
    setSlots((s) => [...s, ...novos]);
  }, [catalogoMap]);

  const removeSlot = (key: string) => {
    setSlots((s) => {
      const target = s.find((x) => x.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return s.filter((x) => x.key !== key);
    });
  };

  const clearAll = () => {
    slots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setSlots([]);
    setDone(0);
  };

  const setSlotExercicio = (key: string, id: string | null) => {
    setSlots((s) => s.map((x) => x.key === key ? { ...x, exercicioId: id, status: "idle", errorMsg: undefined } : x));
  };

  const aplicarOrdem = () => {
    const ids = orderText.split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    if (ids.length === 0) {
      toast.error("Cole IDs (um por linha)");
      return;
    }
    let invalid = 0;
    setSlots((s) => s.map((slot, i) => {
      const id = ids[i];
      if (!id) return slot;
      if (!catalogoMap.has(id)) { invalid++; return slot; }
      return { ...slot, exercicioId: id, status: "idle", errorMsg: undefined };
    }));
    if (invalid > 0) toast.warning(`${invalid} IDs não encontrados no catálogo`);
    else toast.success("Ordem aplicada");
  };

  const atribuidas = slots.filter((s) => s.exercicioId).length;
  const prontas = slots.filter((s) => s.exercicioId && s.status !== "success").length;

  const enviar = async () => {
    const fila = slots.filter((s) => s.exercicioId && s.status !== "success");
    if (fila.length === 0) {
      toast.error("Nada pra enviar");
      return;
    }
    setSending(true);
    setDone(0);
    let okCount = 0;
    let errCount = 0;
    for (const slot of fila) {
      setSlots((s) => s.map((x) => x.key === slot.key ? { ...x, status: "uploading", errorMsg: undefined } : x));
      try {
        const path = `${slot.exercicioId}/${Date.now()}.${slot.ext}`;
        const { error: upErr } = await supabase.storage
          .from("exercicios-imagens")
          .upload(path, slot.file, {
            cacheControl: "31536000",
            upsert: false,
            contentType: slot.file.type,
          });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from("exercicios-imagens").getPublicUrl(path);
        const { error: updErr } = await supabase
          .from("exercicios_catalogo")
          .update({ imagem_url: pub.publicUrl })
          .eq("id", slot.exercicioId!);
        if (updErr) throw updErr;
        setSlots((s) => s.map((x) => x.key === slot.key ? { ...x, status: "success" } : x));
        okCount++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Falha";
        setSlots((s) => s.map((x) => x.key === slot.key ? { ...x, status: "error", errorMsg: msg } : x));
        errCount++;
      }
      setDone((d) => d + 1);
    }
    setSending(false);
    if (okCount > 0) {
      toast.success(`${okCount} imagem(ns) enviada(s)`);
      onComplete();
    }
    if (errCount > 0) toast.error(`${errCount} falha(s)`);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" /> Upload em lote de imagens
          </DialogTitle>
          <DialogDescription>
            Solte várias imagens, mapeie cada uma ao exercício, e envie em sequência.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 pb-4 space-y-4">
          {/* Drop area */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition ${
              dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/60"
            }`}
          >
            <ImagePlus className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm font-medium">Clique ou arraste imagens aqui</p>
            <p className="text-xs text-muted-foreground mt-1">
              PNG, JPG, JPEG, WEBP, GIF · arquivos com nome igual ao ID do exercício são mapeados automaticamente
            </p>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => e.target.files && addFiles(e.target.files)}
            />
          </div>

          {/* Auto-map by order */}
          {slots.length > 0 && (
            <details className="rounded-lg border border-border bg-card p-3">
              <summary className="text-sm font-medium cursor-pointer">Auto-mapear por ordem</summary>
              <div className="mt-2 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Cole uma lista de IDs do catálogo (um por linha). Linhas começando com # são ignoradas.
                </p>
                <Textarea
                  rows={4}
                  value={orderText}
                  onChange={(e) => setOrderText(e.target.value)}
                  placeholder={"# Exemplo\nsupino_reto\nagachamento_livre\nremada_curvada"}
                  className="font-mono text-xs"
                />
                <Button size="sm" variant="outline" onClick={aplicarOrdem}>
                  Aplicar ordem em sequência
                </Button>
              </div>
            </details>
          )}

          {/* Sticky summary */}
          {slots.length > 0 && (
            <div className="sticky top-0 z-10 bg-background/95 backdrop-blur -mx-1 px-1 py-2 flex items-center justify-between gap-2 border-b border-border">
              <div className="text-xs text-muted-foreground">
                <strong className="text-foreground">{slots.length}</strong> imagens ·{" "}
                <strong className="text-foreground">{atribuidas}</strong> atribuídas ·{" "}
                <strong className="text-foreground">{prontas}</strong> pra enviar
              </div>
              <Button size="sm" variant="ghost" onClick={clearAll} disabled={sending}>
                <Trash2 className="h-3 w-3 mr-1" /> Limpar tudo
              </Button>
            </div>
          )}

          {/* Grid */}
          {slots.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {slots.map((slot, i) => (
                <SlotCard
                  key={slot.key}
                  slot={slot}
                  index={i}
                  catalogo={catalogo}
                  catalogoMap={catalogoMap}
                  onPick={(id) => setSlotExercicio(slot.key, id)}
                  onRemove={() => removeSlot(slot.key)}
                  disabled={sending}
                />
              ))}
            </div>
          )}

          {sending && (
            <div className="space-y-1">
              <Progress value={(done / Math.max(1, slots.filter((s) => s.exercicioId && s.status !== "success").length + done)) * 100} />
              <p className="text-xs text-muted-foreground text-center">Enviando… {done}</p>
            </div>
          )}
        </div>

        <div className="border-t border-border px-6 py-3 flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={sending}>
            Fechar
          </Button>
          <Button onClick={enviar} disabled={sending || prontas === 0} className="font-semibold">
            {sending ? (
              <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Enviando…</>
            ) : (
              <>Enviar {prontas} imagem(ns)</>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SlotCard({
  slot, index, catalogo, catalogoMap, onPick, onRemove, disabled,
}: {
  slot: Slot;
  index: number;
  catalogo: CatItem[];
  catalogoMap: Map<string, CatItem>;
  onPick: (id: string | null) => void;
  onRemove: () => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const picked = slot.exercicioId ? catalogoMap.get(slot.exercicioId) : null;

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden flex flex-col">
      <div className="relative aspect-[4/5] bg-muted">
        <img src={slot.previewUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute top-1 left-1 bg-background/80 backdrop-blur px-1.5 py-0.5 rounded text-[10px] font-mono">
          #{index + 1}
        </div>
        {!disabled && slot.status !== "uploading" && (
          <button
            onClick={onRemove}
            className="absolute top-1 right-1 h-6 w-6 rounded bg-background/80 backdrop-blur flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {slot.status === "uploading" && (
          <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {slot.status === "success" && (
          <div className="absolute inset-0 bg-green-500/30 flex items-center justify-center">
            <div className="h-10 w-10 rounded-full bg-green-500 flex items-center justify-center">
              <Check className="h-6 w-6 text-white" />
            </div>
          </div>
        )}
        {slot.status === "error" && (
          <div className="absolute inset-0 bg-destructive/40 flex flex-col items-center justify-center p-2 text-center">
            <AlertCircle className="h-6 w-6 text-destructive-foreground mb-1" />
            <p className="text-[10px] text-destructive-foreground line-clamp-3">{slot.errorMsg}</p>
          </div>
        )}
      </div>
      <div className="p-2 space-y-1">
        <p className="text-[10px] text-muted-foreground truncate" title={slot.file.name}>{slot.file.name}</p>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-between h-8 text-xs font-normal"
              disabled={disabled}
            >
              <span className="truncate">
                {picked ? picked.nome : "Escolher exercício…"}
              </span>
              <ChevronsUpDown className="h-3 w-3 opacity-50 shrink-0 ml-1" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="p-0 w-72" align="start">
            <Command
              filter={(value, search) => {
                const item = catalogoMap.get(value);
                if (!item) return 0;
                const s = search.toLowerCase();
                if (
                  item.id.toLowerCase().includes(s) ||
                  item.nome.toLowerCase().includes(s) ||
                  item.grupo_muscular.toLowerCase().includes(s)
                ) return 1;
                return 0;
              }}
            >
              <CommandInput placeholder="Buscar por nome ou ID…" />
              <CommandList>
                <CommandEmpty>Nenhum encontrado</CommandEmpty>
                <CommandGroup>
                  {catalogo.map((c) => (
                    <CommandItem
                      key={c.id}
                      value={c.id}
                      onSelect={() => {
                        onPick(c.id);
                        setOpen(false);
                      }}
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm truncate">{c.nome}</span>
                        <span className="text-[10px] text-muted-foreground truncate">
                          {c.id} · {c.grupo_muscular}
                        </span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {picked && (
          <p className="text-[10px] text-muted-foreground truncate">{picked.grupo_muscular}</p>
        )}
      </div>
    </div>
  );
}
