import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Dumbbell } from "lucide-react";

export const Route = createFileRoute("/")({
  component: IndexRedirect,
});

function IndexRedirect() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login", replace: true });
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("onboarding_completo")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!data?.onboarding_completo) {
        navigate({ to: "/onboarding", replace: true });
      } else {
        navigate({ to: "/treino", replace: true });
      }
    })();
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground">
      <Dumbbell className="h-10 w-10 text-primary animate-pulse" />
      <p className="text-sm text-muted-foreground">Carregando…</p>
    </div>
  );
}
