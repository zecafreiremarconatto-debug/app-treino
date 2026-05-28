import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/", replace: true });
  }, [user, loading, navigate]);

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);
    if (error) toast.error("Não foi possível entrar: " + error);
    else navigate({ to: "/", replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-3 mb-8">
          <div className="h-14 w-14 rounded-2xl bg-primary/15 ring-1 ring-primary/40 flex items-center justify-center">
            <Dumbbell className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold">App de Treino</h1>
          <p className="text-sm text-muted-foreground">Entre com sua conta para continuar.</p>
        </div>
        <form onSubmit={handle} className="space-y-4 bg-card p-6 rounded-2xl border border-border">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" className="w-full font-semibold text-base" disabled={submitting}>
            {submitting ? "Entrando…" : "Entrar"}
          </Button>
          <p className="text-xs text-muted-foreground text-center pt-2">
            Cadastro fechado. Peça acesso ao administrador.
          </p>
        </form>
      </div>
    </div>
  );
}
