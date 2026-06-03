import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

/**
 * Returns the user_id whose data the current screen should show.
 * Reads `?as=<uuid>` from the URL. If present AND the current user is admin
 * or the personal vinculated, returns it. Otherwise falls back to own id.
 * Also returns the target profile name for "viewing as" UI.
 */
export function useEffectiveUserId() {
  const { user, profile } = useAuth();
  const search = useRouterState({ select: (s) => s.location.search as Record<string, unknown> });
  const navigate = useNavigate();
  const asParam = typeof search?.as === "string" ? (search.as as string) : undefined;
  const [targetName, setTargetName] = useState<string | null>(null);
  const ownId = user?.id ?? "";

  const allowed = !!asParam && (profile?.isAdmin || profile?.role === "personal");
  const effectiveId = allowed ? asParam! : ownId;
  const isViewingAs = effectiveId !== ownId && !!asParam;

  useEffect(() => {
    if (!isViewingAs) { setTargetName(null); return; }
    supabase.from("profiles").select("nome, email").eq("user_id", effectiveId).maybeSingle()
      .then(({ data }) => setTargetName(data?.nome || data?.email || "aluno"));
  }, [effectiveId, isViewingAs]);

  const exit = () => {
    // Strip ?as=... and go back to /alunos for personal, or /admin for admin
    const dest = profile?.isAdmin ? "/admin" : "/alunos";
    navigate({ to: dest });
  };

  return { effectiveUserId: effectiveId, isViewingAs, targetName, exit };
}

export function ViewingAsBanner() {
  const { isViewingAs, targetName, exit } = useEffectiveUserId();
  if (!isViewingAs) return null;
  return (
    <div className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 flex items-center justify-between gap-3 mb-3">
      <div className="text-xs">
        <span className="text-muted-foreground">Visualizando como </span>
        <span className="font-semibold text-foreground">{targetName ?? "…"}</span>
      </div>
      <button onClick={exit} className="text-xs font-semibold text-primary hover:underline">
        Voltar
      </button>
    </div>
  );
}
