import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { MemoriaTreinador } from "@/components/MemoriaTreinador";
import { useEffectiveUserId, ViewingAsBanner } from "@/hooks/use-effective-user";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, GripVertical, ArrowUp, ArrowDown, LogOut, X, BookOpen, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { ImportExportSection } from "@/components/ImportExportSection";

export const Route = createFileRoute("/ajustes")({
  validateSearch: (s: Record<string, unknown>): { as?: string } => ({ as: typeof s.as === "string" ? s.as : undefined }),
  component: () => (
    <AuthGate>
      <AppShell>
        <AjustesPage />
      </AppShell>
    </AuthGate>
  ),
});

type Treino = { id: string; posicao: number; nome: string };
type Exercicio = {
  id: string; treino_id: string; ordem: number; nome: string;
  series: number; reps: string; variacoes: string;
};

function AjustesPage() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { effectiveUserId } = useEffectiveUserId();
  const userId = effectiveUserId;

  const { data: treinos = [], isLoading } = useQuery({
    queryKey: ["treinos", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos").select("*").eq("user_id", userId).order("posicao");
      if (error) throw error;
      return data as Treino[];
    },
  });

  const reload = () => qc.invalidateQueries({ queryKey: ["treinos", userId] });

  const createTreino = async () => {
    const proxPos = (treinos[treinos.length - 1]?.posicao ?? 0) + 1;
    const { error } = await supabase.from("treinos").insert({
      user_id: userId, posicao: proxPos, nome: `Treino ${proxPos}`,
    });
    if (error) toast.error(error.message);
    else { toast.success("Treino criado"); reload(); }
  };

  const moveTreino = async (t: Treino, dir: -1 | 1) => {
    const idx = treinos.findIndex((x) => x.id === t.id);
    const swap = treinos[idx + dir];
    if (!swap) return;
    // swap posicao via a temporary value to avoid unique conflict
    const tempPos = -Math.abs(Date.now() % 100000);
    await supabase.from("treinos").update({ posicao: tempPos }).eq("id", t.id).eq("user_id", userId);
    await supabase.from("treinos").update({ posicao: t.posicao }).eq("id", swap.id).eq("user_id", userId);
    await supabase.from("treinos").update({ posicao: swap.posicao }).eq("id", t.id).eq("user_id", userId);
    reload();
  };

  return (
    <div className="space-y-8">
      <ViewingAsBanner />
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Ajustes</h1>
          <p className="text-sm text-muted-foreground">Gerencie perfil e treinos.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={async () => { await signOut(); navigate({ to: "/login" }); }}>
          <LogOut className="h-4 w-4 mr-1" /> Sair
        </Button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Button asChild variant="secondary" size="lg" className="h-auto py-4 justify-start">
          <Link to="/biblioteca">
            <BookOpen className="h-5 w-5 mr-2 text-primary" />
            <div className="text-left">
              <div className="font-semibold">Ver biblioteca</div>
              <div className="text-xs text-muted-foreground font-normal">Catálogo de exercícios</div>
            </div>
          </Link>
        </Button>
        <Button asChild variant="secondary" size="lg" className="h-auto py-4 justify-start">
          <Link to="/treinos-prontos">
            <ListChecks className="h-5 w-5 mr-2 text-primary" />
            <div className="text-left">
              <div className="font-semibold">Ver treinos prontos</div>
              <div className="text-xs text-muted-foreground font-normal">Modelos para começar</div>
            </div>
          </Link>
        </Button>
      </div>

      <PerfilSection />

      <MemoriaTreinador userId={userId} />

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl">Meus treinos</h2>
          <Button onClick={createTreino} size="sm" className="font-semibold">
            <Plus className="h-4 w-4 mr-1" /> Novo
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : treinos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <p className="text-muted-foreground mb-4">Nenhum treino ainda.</p>
            <Button onClick={createTreino}><Plus className="h-4 w-4 mr-1" /> Criar primeiro treino</Button>
          </div>
        ) : (
          <ul className="space-y-2">
            {treinos.map((t, i) => (
              <TreinoRow
                key={t.id} treino={t} userId={userId} onChanged={reload}
                canUp={i > 0} indice={i + 1} canDown={i < treinos.length - 1}
                onMove={(dir) => moveTreino(t, dir)}
              />
            ))}
          </ul>
        )}
      </section>

      <ImportExportSection userId={userId} />
    </div>
  );
}

function PerfilSection() {
  const { user } = useAuth();
  const userId = user!.id;
  const qc = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle();
      return data;
    },
  });
  const [open, setOpen] = useState(false);
  if (!profile) return null;
  return (
    <section className="surface-sport rounded-2xl border p-5">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-display text-3xl font-extrabold italic shadow-[0_0_20px_-4px_var(--primary)]">
            {(profile.nome || "?").slice(0, 1).toUpperCase()}
          </div>
          <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Perfil</div>
          <div className="text-2xl mt-0.5">{profile.nome || "—"}</div>
          <div className="text-sm text-muted-foreground mt-1">
            Meta: <span className="text-foreground">{profile.peso_meta ?? "—"} kg</span> em{" "}
            <span className="text-foreground">{profile.prazo_semanas ?? "—"} semanas</span>
          </div>
          </div>
        </div>
        <PerfilDialog open={open} onOpenChange={setOpen} onSaved={() => qc.invalidateQueries({ queryKey: ["profile", userId] })} />
      </div>
    </section>
  );
}

function PerfilDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; onSaved: () => void }) {
  const { user } = useAuth();
  const userId = user!.id;
  const { data: profile } = useQuery({
    queryKey: ["profile-edit", userId, open],
    enabled: open,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle();
      return data;
    },
  });
  const [f, setF] = useState<Record<string, string>>({});
  useEffect(() => {
    if (profile) setF({
      nome: profile.nome ?? "", idade: String(profile.idade ?? ""), altura: String(profile.altura ?? ""),
      peso_meta: String(profile.peso_meta ?? ""), prazo_semanas: String(profile.prazo_semanas ?? ""),
      objetivo: profile.objetivo ?? "", nivel_atividade: profile.nivel_atividade ?? "", sexo: profile.sexo ?? "",
    });
  }, [profile]);
  const save = async () => {
    const { error } = await supabase.from("profiles").update({
      nome: f.nome, idade: +f.idade || null, altura: +f.altura || null,
      peso_meta: +f.peso_meta || null, prazo_semanas: +f.prazo_semanas || null,
      objetivo: f.objetivo || null, nivel_atividade: f.nivel_atividade || null,
      sexo: f.sexo || null, updated_at: new Date().toISOString(),
    }).eq("user_id", userId);
    if (error) toast.error(error.message);
    else { toast.success("Perfil atualizado"); onSaved(); onOpenChange(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm"><Pencil className="h-4 w-4 mr-1" /> Editar</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editar perfil</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Nome</Label><Input value={f.nome ?? ""} onChange={(e) => setF((s) => ({ ...s, nome: e.target.value }))} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Idade</Label><Input type="number" value={f.idade ?? ""} onChange={(e) => setF((s) => ({ ...s, idade: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Altura (cm)</Label><Input type="number" value={f.altura ?? ""} onChange={(e) => setF((s) => ({ ...s, altura: e.target.value }))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Peso meta (kg)</Label><Input type="number" step="0.1" value={f.peso_meta ?? ""} onChange={(e) => setF((s) => ({ ...s, peso_meta: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Prazo (semanas)</Label><Input type="number" value={f.prazo_semanas ?? ""} onChange={(e) => setF((s) => ({ ...s, prazo_semanas: e.target.value }))} /></div>
          </div>
          <div className="space-y-1.5">
            <Label>Objetivo</Label>
            <select className="w-full rounded-md bg-input border border-border px-3 py-2 text-sm" value={f.objetivo ?? ""} onChange={(e) => setF((s) => ({ ...s, objetivo: e.target.value }))}>
              <option value="">—</option>
              <option value="perder_gordura">Perder gordura</option>
              <option value="ganhar_massa">Ganhar massa</option>
              <option value="recomposicao">Recomposição</option>
              <option value="manter">Manter</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Nível de atividade</Label>
            <select className="w-full rounded-md bg-input border border-border px-3 py-2 text-sm" value={f.nivel_atividade ?? ""} onChange={(e) => setF((s) => ({ ...s, nivel_atividade: e.target.value }))}>
              <option value="">—</option>
              <option value="sedentario">Sedentário</option>
              <option value="leve">Leve</option>
              <option value="moderado">Moderado</option>
              <option value="intenso">Intenso</option>
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={save} className="font-semibold">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TreinoRow({
  treino, userId, onChanged, canUp, canDown, onMove, indice,
}: {
  treino: Treino; userId: string; onChanged: () => void;
  canUp: boolean; canDown: boolean; onMove: (dir: -1 | 1) => void; indice: number;
}) {
  const [open, setOpen] = useState(false);
  const del = async () => {
    const { error } = await supabase.from("treinos").delete().eq("id", treino.id).eq("user_id", userId);
    if (error) toast.error(error.message);
    else { toast.success("Treino excluído"); onChanged(); }
  };
  return (
    <li className="flex items-center gap-2 rounded-xl bg-card border border-border p-3">
      <div className="flex flex-col">
        <button disabled={!canUp} onClick={() => onMove(-1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30 p-1 min-h-0 h-auto"><ArrowUp className="h-4 w-4" /></button>
        <button disabled={!canDown} onClick={() => onMove(1)} className="text-muted-foreground hover:text-foreground disabled:opacity-30 p-1 min-h-0 h-auto"><ArrowDown className="h-4 w-4" /></button>
      </div>
      <GripVertical className="h-4 w-4 text-muted-foreground" />
      <div className="flex-1 min-w-0">
        <div className="text-xs text-muted-foreground">Treino {indice}</div>
        <div className="font-semibold truncate">{treino.nome}</div>
      </div>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <Pencil className="h-4 w-4 mr-1" /> Editar
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir treino?</AlertDialogTitle>
            <AlertDialogDescription>
              "{treino.nome}" e todos os seus exercícios serão removidos. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={del} className="bg-destructive text-destructive-foreground">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <TreinoEditor open={open} onOpenChange={setOpen} treino={treino} userId={userId} onSaved={onChanged} />
    </li>
  );
}

function TreinoEditor({
  open, onOpenChange, treino, userId, onSaved,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  treino: Treino; userId: string; onSaved: () => void;
}) {
  const [nome, setNome] = useState(treino.nome);
  const [exs, setExs] = useState<Exercicio[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNome(treino.nome);
    (async () => {
      setLoading(true);
      const { data } = await supabase.from("exercicios").select("*").eq("treino_id", treino.id).order("ordem");
      setExs((data as Exercicio[]) ?? []);
      setLoading(false);
    })();
  }, [open, treino]);

  const addEx = () => {
    setExs((arr) => [...arr, {
      id: `tmp-${Date.now()}-${Math.random()}`, treino_id: treino.id,
      ordem: arr.length + 1, nome: "", series: 3, reps: "8-10", variacoes: "",
    }]);
  };

  const updateEx = (id: string, patch: Partial<Exercicio>) =>
    setExs((arr) => arr.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const removeEx = (id: string) =>
    setExs((arr) => arr.filter((e) => e.id !== id).map((e, i) => ({ ...e, ordem: i + 1 })));

  const save = async () => {
    setLoading(true);
    // Update treino name
    const { error: tErr } = await supabase.from("treinos").update({ nome: nome.trim() || `Treino ${treino.posicao}` }).eq("id", treino.id).eq("user_id", userId);
    if (tErr) { setLoading(false); toast.error(tErr.message); return; }

    // Replace all exercises (simple strategy: delete + insert)
    const { error: dErr } = await supabase.from("exercicios").delete().eq("treino_id", treino.id).eq("user_id", userId);
    if (dErr) { setLoading(false); toast.error(dErr.message); return; }

    if (exs.length > 0) {
      const rows = exs.map((e, i) => ({
        user_id: userId, treino_id: treino.id, ordem: i + 1,
        nome: e.nome.trim() || `Exercício ${i + 1}`,
        series: e.series || 1, reps: e.reps || "8-10", variacoes: e.variacoes ?? "",
      }));
      const { error: iErr } = await supabase.from("exercicios").insert(rows);
      if (iErr) { setLoading(false); toast.error(iErr.message); return; }
    }

    setLoading(false);
    toast.success("Treino salvo");
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editar Treino {treino.posicao}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome do treino</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Peito + Tríceps + Core" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Exercícios</Label>
              <Button size="sm" variant="secondary" onClick={addEx}><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
            </div>
            {loading && <p className="text-sm text-muted-foreground">Carregando…</p>}
            {exs.length === 0 && !loading && (
              <p className="text-sm text-muted-foreground py-4 text-center border border-dashed border-border rounded-lg">
                Nenhum exercício. Clique em "Adicionar".
              </p>
            )}
            <ul className="space-y-3">
              {exs.map((e, idx) => (
                <li key={e.id} className="rounded-xl border border-border bg-background p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">#{idx + 1}</span>
                    <Button size="sm" variant="ghost" onClick={() => removeEx(e.id)} className="text-destructive">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <Input placeholder="Nome do exercício" value={e.nome} onChange={(ev) => updateEx(e.id, { nome: ev.target.value })} />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Séries</Label>
                      <Input type="number" inputMode="numeric" value={e.series} onChange={(ev) => updateEx(e.id, { series: +ev.target.value || 0 })} />
                    </div>
                    <div>
                      <Label className="text-xs">Reps</Label>
                      <Input placeholder="8-10" value={e.reps} onChange={(ev) => updateEx(e.id, { reps: ev.target.value })} />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Variações (separe com " / ")</Label>
                    <Input placeholder="Barra / Halteres / Máquina" value={e.variacoes} onChange={(ev) => updateEx(e.id, { variacoes: ev.target.value })} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={save} disabled={loading} className="font-semibold">{loading ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
