import { useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Clock } from "lucide-react";

export function AuthGate({ children }: { children: ReactNode; requireOnboarding?: boolean }) {
  const { user, loading, profile, signOut } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login", replace: true });
  }, [user, loading, navigate]);

  if (loading || !user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        Carregando…
      </div>
    );
  }

  if (!profile.aprovado) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-background">
        <div className="max-w-sm w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-primary/15 ring-1 ring-primary/40 flex items-center justify-center mx-auto">
            <Clock className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-xl font-display font-bold">Aguardando aprovação</h1>
          <p className="text-sm text-muted-foreground">
            Sua conta foi criada e está aguardando aprovação do administrador. Você receberá acesso assim que for liberada.
          </p>
          <Button variant="outline" onClick={signOut} className="w-full">Sair</Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
