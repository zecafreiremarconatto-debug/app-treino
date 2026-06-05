import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ShieldCheck, Check, X, Users, DollarSign, Sparkles, Infinity as InfinityIcon, Calendar, Eye, BookOpen } from "lucide-react";
import { CatalogoTab } from "@/components/admin/CatalogoTab";

export const Route = createFileRoute("/admin")({
  component: () => (
    <AuthGate>
      <AppShell><AdminPage /></AppShell>
    </AuthGate>
  ),
});

type Profile = {
  user_id: string;
  email: string | null;
  nome: string | null;
  aprovado: boolean;
  created_at: string;
  personal_id: string | null;
  treinador_virtual_ativo: boolean;
  quer_treinador_virtual: boolean;
  valor_plano_mensal: number | null;
  objetivo_detalhado: string | null;
};

type Plano = {
  id: string;
  user_id: string;
  tipo: "trial" | "mensal" | "vitalicio";
  inicio: string;
  fim: string | null;
  valor_pago: number | null;
  observacao: string | null;
  created_at: string;
};

type RoleRow = { user_id: string; role: "admin" | "personal" | "user" };

function AdminPage() {
  const { profile, loading } = useAuth();
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && profile && !profile.isAdmin) navigate({ to: "/", replace: true });
  }, [profile, loading, navigate]);

  const load = useCallback(async () => {
    const [{ data: p }, { data: pl }, { data: r }, { data: fin }, { data: planSens }] = await Promise.all([
      supabase.from("profiles")
        .select("user_id, email, nome, aprovado, created_at, personal_id, treinador_virtual_ativo, quer_treinador_virtual, objetivo_detalhado")
        .order("created_at", { ascending: false }),
      supabase.from("planos_usuario")
        .select("id, user_id, tipo, inicio, fim, meses_liberados, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.rpc("admin_get_profile_financials"),
      supabase.rpc("admin_get_planos_sensitive"),
    ]);
    const finMap = new Map<string, number | null>(
      ((fin ?? []) as Array<{ user_id: string; valor_plano_mensal: number | null }>).map((f) => [f.user_id, f.valor_plano_mensal])
    );
    const planSensMap = new Map<string, { valor_pago: number | null; observacao: string | null; stripe_subscription_id: string | null; stripe_customer_id: string | null }>(
      ((planSens ?? []) as Array<{ id: string; valor_pago: number | null; observacao: string | null; stripe_subscription_id: string | null; stripe_customer_id: string | null }>).map((x) => [x.id, x])
    );
    setProfiles(((p ?? []) as Array<Omit<Profile, "valor_plano_mensal">>).map((row) => ({
      ...row,
      valor_plano_mensal: finMap.get(row.user_id) ?? null,
    })) as Profile[]);
    setPlanos(((pl ?? []) as Array<Omit<Plano, "valor_pago" | "observacao">>).map((row) => ({
      ...row,
      valor_pago: planSensMap.get(row.id)?.valor_pago ?? null,
      observacao: planSensMap.get(row.id)?.observacao ?? null,
    })) as Plano[]);
    setRoles((r ?? []) as RoleRow[]);
  }, []);

  useEffect(() => { if (profile?.isAdmin) load(); }, [profile?.isAdmin, load]);

  if (!profile?.isAdmin) return null;

  const setApproval = async (uid: string, value: boolean) => {
    setBusy(uid);
    const { error } = await supabase.from("profiles").update({ aprovado: value }).eq("user_id", uid);
    setBusy(null);
    if (error) toast.error(error.message);
    else {
      toast.success(value ? "Usuário aprovado (trial 7d criado)" : "Acesso revogado");
      load();
    }
  };

  const pending = profiles.filter((p) => !p.aprovado);
  const approved = profiles.filter((p) => p.aprovado);

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <ShieldCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-display font-bold">Administração</h1>
      </header>

      <Tabs defaultValue="aprovacoes" className="space-y-5">
        <TabsList className="grid w-full grid-cols-4 h-12 p-1 rounded-xl">
          <TabsTrigger value="aprovacoes" className="gap-1 text-xs h-full rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Check className="h-3.5 w-3.5" /> Aprovações
            {pending.length > 0 && <span className="ml-1 bg-destructive text-destructive-foreground rounded-full text-[10px] px-1.5">{pending.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="gestao" className="gap-1 text-xs h-full rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Users className="h-3.5 w-3.5" /> Gestão
          </TabsTrigger>
          <TabsTrigger value="financeiro" className="gap-1 text-xs h-full rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <DollarSign className="h-3.5 w-3.5" /> Financeiro
          </TabsTrigger>
          <TabsTrigger value="catalogo" className="gap-1 text-xs h-full rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <BookOpen className="h-3.5 w-3.5" /> Catálogo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="aprovacoes" className="space-y-4 mt-0">
          <Section title={`Aguardando aprovação (${pending.length})`}>
            {pending.length === 0
              ? <Empty>Nenhum cadastro pendente.</Empty>
              : pending.map((u) => (
                <PendingRow key={u.user_id} u={u} busy={busy === u.user_id} onApprove={() => setApproval(u.user_id, true)} />
              ))}
          </Section>
          <Section title={`Aprovados (${approved.length})`}>
            {approved.map((u) => (
              <ApprovedRow key={u.user_id} u={u} busy={busy === u.user_id} onRevoke={() => setApproval(u.user_id, false)} />
            ))}
          </Section>
        </TabsContent>

        <TabsContent value="gestao" className="space-y-4 mt-0">
          <GestaoTab profiles={approved} planos={planos} roles={roles} reload={load} />
        </TabsContent>

        <TabsContent value="financeiro" className="space-y-4 mt-0">
          <FinanceiroTab profiles={approved} planos={planos} />
        </TabsContent>

        <TabsContent value="catalogo" className="space-y-4 mt-0">
          <CatalogoTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground bg-card border border-border rounded-xl p-4">{children}</p>;
}

function PendingRow({ u, busy, onApprove }: { u: Profile; busy: boolean; onApprove: () => void }) {
  return (
    <div className="bg-card border border-border rounded-xl p-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium truncate">{u.nome || u.email || u.user_id}</p>
        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
        <p className="text-[10px] text-muted-foreground">{new Date(u.created_at).toLocaleString("pt-BR")}</p>
        {u.quer_treinador_virtual && (
          <p className="text-[10px] text-primary mt-0.5 inline-flex items-center gap-1"><Sparkles className="h-2.5 w-2.5" />Quer treinador virtual</p>
        )}
      </div>
      <Button size="sm" disabled={busy} onClick={onApprove}>
        <Check className="h-4 w-4 mr-1" /> Aprovar
      </Button>
    </div>
  );
}

function ApprovedRow({ u, busy, onRevoke }: { u: Profile; busy: boolean; onRevoke: () => void }) {
  return (
    <div className="bg-card border border-border rounded-xl p-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium truncate text-sm">{u.nome || u.email || u.user_id}</p>
        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
      </div>
      <Button size="sm" variant="outline" disabled={busy} onClick={onRevoke}>
        <X className="h-4 w-4 mr-1" /> Revogar
      </Button>
    </div>
  );
}

function planoStatus(planos: Plano[], userId: string): { label: string; tone: "ok" | "warn" | "bad" | "muted"; fim: string | null } {
  const today = new Date().toISOString().slice(0, 10);
  const meus = planos.filter((p) => p.user_id === userId);
  if (meus.length === 0) return { label: "Sem plano", tone: "muted", fim: null };
  const vit = meus.find((p) => p.tipo === "vitalicio" && (p.fim === null || p.fim >= today));
  if (vit) return { label: "Vitalício", tone: "ok", fim: null };
  const ativos = meus.filter((p) => p.fim === null || p.fim >= today);
  if (ativos.length === 0) {
    const last = meus[0];
    return { label: `Expirou ${last.fim ?? ""}`, tone: "bad", fim: last.fim };
  }
  const top = ativos.sort((a, b) => (b.fim ?? "9").localeCompare(a.fim ?? "9"))[0];
  if (!top.fim) return { label: "Ativo", tone: "ok", fim: null };
  const dias = Math.ceil((new Date(top.fim).getTime() - new Date(today).getTime()) / 86400000);
  if (top.tipo === "trial") return { label: `Trial ${dias}d`, tone: dias <= 2 ? "warn" : "ok", fim: top.fim };
  return { label: `Vence ${top.fim} (${dias}d)`, tone: dias <= 7 ? "warn" : "ok", fim: top.fim };
}

function GestaoTab({ profiles, planos, roles, reload }: {
  profiles: Profile[]; planos: Plano[]; roles: RoleRow[]; reload: () => void;
}) {
  const [filter, setFilter] = useState<"todos" | "personal" | "aluno">("todos");
  const [search, setSearch] = useState("");

  const rolesByUser = useMemo(() => {
    const m = new Map<string, Set<string>>();
    roles.forEach((r) => {
      const s = m.get(r.user_id) ?? new Set();
      s.add(r.role); m.set(r.user_id, s);
    });
    return m;
  }, [roles]);

  const personals = useMemo(() => profiles.filter((p) => rolesByUser.get(p.user_id)?.has("personal")), [profiles, rolesByUser]);

  const filtered = useMemo(() => {
    let arr = profiles;
    if (filter === "personal") arr = arr.filter((p) => rolesByUser.get(p.user_id)?.has("personal"));
    if (filter === "aluno") arr = arr.filter((p) => !rolesByUser.get(p.user_id)?.has("personal") && !rolesByUser.get(p.user_id)?.has("admin"));
    if (search.trim()) {
      const q = search.toLowerCase();
      arr = arr.filter((p) => (p.nome?.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q)));
    }
    return arr;
  }, [profiles, filter, search, rolesByUser]);

  return (
    <div className="space-y-3">
      <div className="flex gap-2 items-center">
        <Input placeholder="Buscar nome/email…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-9" />
        <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="personal">Personals</SelectItem>
            <SelectItem value="aluno">Alunos</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <ul className="space-y-2">
        {filtered.map((u) => (
          <UserCard
            key={u.user_id} u={u}
            roles={rolesByUser.get(u.user_id) ?? new Set()}
            status={planoStatus(planos, u.user_id)}
            personals={personals}
            reload={reload}
          />
        ))}
      </ul>
    </div>
  );
}

function UserCard({ u, roles, status, personals, reload }: {
  u: Profile; roles: Set<string>; status: ReturnType<typeof planoStatus>;
  personals: Profile[]; reload: () => void;
}) {
  const isPersonal = roles.has("personal");
  const isAdminRole = roles.has("admin");
  const [busy, setBusy] = useState(false);
  const [valorInput, setValorInput] = useState(String(u.valor_plano_mensal ?? ""));

  const togglePersonal = async () => {
    setBusy(true);
    if (isPersonal) {
      await supabase.from("user_roles").delete().eq("user_id", u.user_id).eq("role", "personal");
      toast.success("Removido como personal");
    } else {
      await supabase.from("user_roles").insert({ user_id: u.user_id, role: "personal" });
      toast.success("Marcado como personal");
    }
    setBusy(false);
    reload();
  };

  const updatePersonalLink = async (personalId: string | null) => {
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ personal_id: personalId }).eq("user_id", u.user_id);
    setBusy(false);
    if (error) toast.error(error.message);
    else { toast.success("Vínculo atualizado"); reload(); }
  };

  const updateTreinadorVirtual = async (v: boolean) => {
    const { error } = await supabase.from("profiles").update({ treinador_virtual_ativo: v }).eq("user_id", u.user_id);
    if (error) toast.error(error.message);
    else { toast.success(v ? "Treinador virtual liberado" : "Treinador virtual bloqueado"); reload(); }
  };

  const salvarValor = async () => {
    const n = valorInput.trim() === "" ? null : Number(valorInput);
    const { error } = await supabase.from("profiles").update({ valor_plano_mensal: n }).eq("user_id", u.user_id);
    if (error) toast.error(error.message);
    else { toast.success("Valor atualizado"); reload(); }
  };

  const toneClass =
    status.tone === "ok" ? "text-primary" :
    status.tone === "warn" ? "text-amber-400" :
    status.tone === "bad" ? "text-destructive" : "text-muted-foreground";

  return (
    <li className="bg-card border border-border rounded-xl p-3 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-semibold truncate flex items-center gap-2">
            {u.nome || u.email}
            {isAdminRole && <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground">admin</span>}
            {isPersonal && <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">personal</span>}
          </div>
          <div className="text-xs text-muted-foreground truncate">{u.email}</div>
          <div className={`text-xs mt-1 font-medium ${toneClass}`}>{status.label}</div>
        </div>
        <a
          href={`/dashboard?as=${u.user_id}`}
          className="text-xs inline-flex items-center gap-1 px-2 py-1 rounded border border-border hover:border-primary"
        >
          <Eye className="h-3 w-3" /> ver
        </a>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="space-y-1">
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider">Personal vinculado</label>
          <Select
            value={u.personal_id ?? "__none__"}
            onValueChange={(v) => updatePersonalLink(v === "__none__" ? null : v)}
            disabled={isPersonal || busy}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">Sem personal</SelectItem>
              {personals.filter((p) => p.user_id !== u.user_id).map((p) => (
                <SelectItem key={p.user_id} value={p.user_id}>{p.nome || p.email}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider">Valor mensal (R$)</label>
          <div className="flex gap-1">
            <Input type="number" inputMode="decimal" step="0.01" value={valorInput}
              onChange={(e) => setValorInput(e.target.value)} onBlur={salvarValor}
              placeholder="0,00" className="h-8 text-xs" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <Switch checked={u.treinador_virtual_ativo} onCheckedChange={updateTreinadorVirtual} />
          <span className="text-xs">
            <Sparkles className="inline h-3 w-3 mr-1" />Treinador virtual
            {u.quer_treinador_virtual && !u.treinador_virtual_ativo && (
              <span className="ml-1 text-[10px] text-amber-400">(solicitou)</span>
            )}
          </span>
        </div>
        <Button size="sm" variant="outline" className="text-xs h-7" onClick={togglePersonal} disabled={busy || isAdminRole}>
          {isPersonal ? "Remover personal" : "Tornar personal"}
        </Button>
      </div>

      <div className="flex justify-end pt-1">
        <PlanoDialog userId={u.user_id} onChanged={reload} />
      </div>
    </li>
  );
}

function PlanoDialog({ userId, onChanged }: { userId: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [valor, setValor] = useState("");
  const [obs, setObs] = useState("");

  const addPlano = async (tipo: "trial" | "mensal" | "vitalicio", meses: number | null) => {
    setBusy(true);
    const inicio = new Date().toISOString().slice(0, 10);
    let fim: string | null = null;
    if (tipo === "trial") {
      const d = new Date(); d.setDate(d.getDate() + 7);
      fim = d.toISOString().slice(0, 10);
    } else if (tipo === "mensal" && meses) {
      const d = new Date(); d.setMonth(d.getMonth() + meses);
      fim = d.toISOString().slice(0, 10);
    }
    const { error } = await supabase.from("planos_usuario").insert({
      user_id: userId, tipo, inicio, fim,
      meses_liberados: meses, valor_pago: valor ? Number(valor) : null,
      observacao: obs || null,
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else { toast.success("Plano adicionado"); setOpen(false); setValor(""); setObs(""); onChanged(); }
  };

  const encerrar = async () => {
    setBusy(true);
    const hoje = new Date().toISOString().slice(0, 10);
    const yest = new Date(); yest.setDate(yest.getDate() - 1);
    const { error } = await supabase.from("planos_usuario")
      .update({ fim: yest.toISOString().slice(0, 10), observacao: "Encerrado pelo admin em " + hoje })
      .eq("user_id", userId).or(`fim.is.null,fim.gte.${hoje}`);
    setBusy(false);
    if (error) toast.error(error.message);
    else { toast.success("Plano encerrado"); setOpen(false); onChanged(); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary" className="text-xs h-7">
          <Calendar className="h-3 w-3 mr-1" /> Gerenciar plano
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Liberar / renovar plano</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Valor pago (R$)</Label><Input type="number" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></div>
            <div><Label className="text-xs">Observação</Label><Input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="ex: pago via PIX" /></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[1, 3, 6, 12].map((m) => (
              <Button key={m} size="sm" disabled={busy} onClick={() => addPlano("mensal", m)}>+{m} {m === 1 ? "mês" : "meses"}</Button>
            ))}
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => addPlano("trial", null)}>Trial 7d</Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => addPlano("vitalicio", null)}>
              <InfinityIcon className="h-3 w-3 mr-1" /> Vitalício
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="destructive" disabled={busy} onClick={encerrar}>Encerrar plano atual</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FinanceiroTab({ profiles, planos }: { profiles: Profile[]; planos: Plano[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const linhas = profiles.map((p) => {
    const status = planoStatus(planos, p.user_id);
    return { ...p, status };
  });
  const ativos = linhas.filter((l) => l.status.tone === "ok" || l.status.tone === "warn");
  const totalMensal = ativos.reduce((acc, l) => acc + (l.valor_plano_mensal ?? 0), 0);

  const proximos30 = ativos.filter((l) => {
    if (!l.status.fim) return false;
    const dias = Math.ceil((new Date(l.status.fim).getTime() - new Date(today).getTime()) / 86400000);
    return dias <= 30 && dias >= 0;
  }).sort((a, b) => (a.status.fim ?? "").localeCompare(b.status.fim ?? ""));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Receita mensal</div>
          <div className="text-2xl font-display font-bold text-primary mt-1">
            R$ {totalMensal.toFixed(2).replace(".", ",")}
          </div>
          <div className="text-xs text-muted-foreground">{ativos.length} usuários ativos</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Vencendo &lt; 30d</div>
          <div className="text-2xl font-display font-bold mt-1">{proximos30.length}</div>
        </div>
      </div>

      <Section title="Usuários ativos">
        <ul className="space-y-1.5">
          {ativos.map((l) => (
            <li key={l.user_id} className="flex items-center justify-between bg-card border border-border rounded-lg px-3 py-2 text-sm">
              <div className="min-w-0">
                <div className="truncate">{l.nome || l.email}</div>
                <div className="text-[10px] text-muted-foreground">{l.status.label}</div>
              </div>
              <div className="font-mono text-sm">R$ {(l.valor_plano_mensal ?? 0).toFixed(2).replace(".", ",")}</div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Próximos vencimentos (30 dias)">
        {proximos30.length === 0 ? <Empty>Nenhum vencimento próximo.</Empty> : (
          <ul className="space-y-1.5">
            {proximos30.map((l) => (
              <li key={l.user_id} className="flex items-center justify-between bg-card border border-border rounded-lg px-3 py-2 text-sm">
                <div className="truncate">{l.nome || l.email}</div>
                <div className="text-xs text-amber-400">{l.status.fim}</div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
