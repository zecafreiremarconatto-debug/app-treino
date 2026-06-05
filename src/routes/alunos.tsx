import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Users, Dumbbell, BarChart3, Apple, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/alunos")({
  component: () => (
    <AuthGate>
      <AppShell>
        <AlunosPage />
      </AppShell>
    </AuthGate>
  ),
});

function AlunosPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (profile && profile.role !== "personal" && !profile.isAdmin) {
      navigate({ to: "/treino", replace: true });
    }
  }, [profile, navigate]);

  const personalId = user?.id ?? "";
  const { data: alunos = [], isLoading } = useQuery({
    queryKey: ["alunos", personalId],
    enabled: !!personalId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, nome, email, objetivo_detalhado, objetivo")
        .eq("personal_id", personalId)
        .order("nome", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-display font-bold">Meus Alunos</h1>
          <p className="text-sm text-muted-foreground">Acompanhe treinos e evolução.</p>
        </div>
      </header>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : alunos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum aluno vinculado ainda. Peça pro admin vincular alunos a você.
        </div>
      ) : (
        <ul className="space-y-2">
          {alunos.map((a) => (
            <li key={a.user_id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display font-semibold truncate">{a.nome || a.email}</div>
                  {a.objetivo_detalhado && (
                    <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.objetivo_detalhado}</div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3">
                <AlunoLink to="/treino" alunoId={a.user_id} icon={Dumbbell} label="Meu Treino" />
                <AlunoLink to="/dashboard" alunoId={a.user_id} icon={BarChart3} label="Evolução" />
                <AlunoLink to="/nutricao" alunoId={a.user_id} icon={Apple} label="Nutrição" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AlunoLink({ to, alunoId, icon: Icon, label }: {
  to: "/treino" | "/dashboard" | "/nutricao";
  alunoId: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <Link
      to={to}
      search={{ as: alunoId } as never}
      className="flex items-center justify-center gap-1.5 rounded-lg border border-border hover:border-primary hover:bg-primary/10 px-2 py-2 text-xs font-medium transition-colors"
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
      <ChevronRight className="h-3 w-3 opacity-50" />
    </Link>
  );
}
