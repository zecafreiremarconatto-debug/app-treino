import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ShieldCheck, Check, X } from "lucide-react";

export const Route = createFileRoute("/admin")({
  component: () => (
    <AuthGate>
      <AppShell><AdminPage /></AppShell>
    </AuthGate>
  ),
});

interface PendingProfile {
  user_id: string;
  email: string | null;
  nome: string | null;
  aprovado: boolean;
  created_at: string;
}

function AdminPage() {
  const { profile, loading } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<PendingProfile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && profile && !profile.isAdmin) navigate({ to: "/", replace: true });
  }, [profile, loading, navigate]);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("user_id, email, nome, aprovado, created_at")
      .order("created_at", { ascending: false });
    if (error) { toast.error(error.message); return; }
    setRows(data ?? []);
  }, []);

  useEffect(() => { if (profile?.isAdmin) load(); }, [profile?.isAdmin, load]);

  const setApproval = async (uid: string, value: boolean) => {
    setBusy(uid);
    const { error } = await supabase.from("profiles").update({ aprovado: value }).eq("user_id", uid);
    setBusy(null);
    if (error) toast.error(error.message);
    else {
      toast.success(value ? "Usuário aprovado" : "Acesso revogado");
      load();
    }
  };

  if (!profile?.isAdmin) return null;

  const pending = rows.filter((r) => !r.aprovado);
  const approved = rows.filter((r) => r.aprovado);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-display font-bold">Administração de usuários</h1>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Aguardando aprovação ({pending.length})
        </h2>
        {pending.length === 0 && (
          <p className="text-sm text-muted-foreground bg-card border border-border rounded-xl p-4">
            Nenhum cadastro pendente.
          </p>
        )}
        {pending.map((u) => (
          <UserRow key={u.user_id} u={u} busy={busy === u.user_id} onApprove={() => setApproval(u.user_id, true)} />
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Aprovados ({approved.length})
        </h2>
        {approved.map((u) => (
          <UserRow key={u.user_id} u={u} busy={busy === u.user_id} approved onRevoke={() => setApproval(u.user_id, false)} />
        ))}
      </section>
    </div>
  );
}

function UserRow({ u, busy, approved, onApprove, onRevoke }: {
  u: PendingProfile;
  busy: boolean;
  approved?: boolean;
  onApprove?: () => void;
  onRevoke?: () => void;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium truncate">{u.nome || u.email || u.user_id}</p>
        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
        <p className="text-xs text-muted-foreground">{new Date(u.created_at).toLocaleString()}</p>
      </div>
      {approved ? (
        <Button size="sm" variant="outline" disabled={busy} onClick={onRevoke}>
          <X className="h-4 w-4 mr-1" /> Revogar
        </Button>
      ) : (
        <Button size="sm" disabled={busy} onClick={onApprove}>
          <Check className="h-4 w-4 mr-1" /> Aprovar
        </Button>
      )}
    </div>
  );
}
