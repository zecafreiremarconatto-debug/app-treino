import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { APP_NAME } from "@/lib/app-config";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { user, loading, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/", replace: true });
  }, [user, loading, navigate]);

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    if (mode === "login") {
      const { error } = await signIn(email, password);
      setSubmitting(false);
      if (error) toast.error("Não foi possível entrar: " + error);
      else navigate({ to: "/", replace: true });
    } else {
      const { error } = await signUp(email, password);
      setSubmitting(false);
      if (error) {
        toast.error("Não foi possível cadastrar: " + error);
      } else {
        toast.success("Cadastro enviado! Aguarde a aprovação do administrador.");
        setMode("login");
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-3 mb-8">
          <div className="h-14 w-14 rounded-2xl bg-primary/15 ring-1 ring-primary/40 flex items-center justify-center">
            <Dumbbell className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold">{APP_NAME}</h1>
          <p className="text-sm text-muted-foreground">Entre ou crie sua conta para começar.</p>
        </div>
        <div className="bg-card p-6 rounded-2xl border border-border space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted/40 border border-border">
            {(["login", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "py-2 text-sm font-semibold rounded-lg transition-all",
                  mode === m
                    ? "bg-primary text-primary-foreground shadow-[0_0_12px_var(--primary)]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "login" ? "Entrar" : "Cadastrar"}
              </button>
            ))}
          </div>
          <form onSubmit={handle} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full font-semibold text-base" disabled={submitting}>
              {submitting ? (mode === "login" ? "Entrando…" : "Cadastrando…") : mode === "login" ? "Entrar" : "Criar conta"}
            </Button>
            {mode === "signup" && (
              <p className="text-xs text-muted-foreground text-center">
                Novos cadastros precisam ser aprovados pelo administrador antes de acessar o app.
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
