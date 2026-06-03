import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "personal" | "aluno";

interface PlanoInfo {
  ativo: boolean;
  tipo: "trial" | "mensal" | "vitalicio" | null;
  fim: string | null; // ISO date or null (vitalicio)
  diasRestantes: number | null;
}

interface ProfileInfo {
  aprovado: boolean;
  onboarding_completo: boolean;
  isAdmin: boolean;
  role: AppRole;
  sexo: string | null;
  nome: string | null;
  personal_id: string | null;
  treinador_virtual_ativo: boolean;
  quer_treinador_virtual: boolean;
  plano: PlanoInfo;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  profile: ProfileInfo | null;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function computePlano(rows: { tipo: string; fim: string | null }[]): PlanoInfo {
  const today = new Date().toISOString().slice(0, 10);
  const ativos = rows.filter((r) => r.fim === null || r.fim >= today);
  if (ativos.length === 0) return { ativo: false, tipo: null, fim: null, diasRestantes: null };
  // pick best: vitalicio > furthest fim
  const vit = ativos.find((r) => r.tipo === "vitalicio");
  if (vit) return { ativo: true, tipo: "vitalicio", fim: null, diasRestantes: null };
  const sorted = [...ativos].sort((a, b) => (b.fim ?? "").localeCompare(a.fim ?? ""));
  const top = sorted[0];
  const diff = top.fim ? Math.ceil((new Date(top.fim).getTime() - new Date(today).getTime()) / 86400000) : null;
  return { ativo: true, tipo: (top.tipo as PlanoInfo["tipo"]) ?? null, fim: top.fim, diasRestantes: diff };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileInfo | null>(null);

  const loadProfile = async (uid: string) => {
    const [{ data: p }, { data: roles }, { data: planos }] = await Promise.all([
      supabase.from("profiles")
        .select("aprovado, onboarding_completo, sexo, nome, personal_id, treinador_virtual_ativo, quer_treinador_virtual")
        .eq("user_id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("planos_usuario").select("tipo, fim").eq("user_id", uid),
    ]);
    const roleSet = new Set((roles ?? []).map((r) => r.role));
    let role: AppRole = "aluno";
    if (roleSet.has("admin")) role = "admin";
    else if (roleSet.has("personal")) role = "personal";

    setProfile({
      aprovado: p?.aprovado ?? false,
      onboarding_completo: p?.onboarding_completo ?? false,
      isAdmin: role === "admin",
      role,
      sexo: p?.sexo ?? null,
      nome: p?.nome ?? null,
      personal_id: p?.personal_id ?? null,
      treinador_virtual_ativo: p?.treinador_virtual_ativo ?? false,
      quer_treinador_virtual: p?.quer_treinador_virtual ?? false,
      plano: computePlano((planos ?? []) as { tipo: string; fim: string | null }[]),
    });
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setTimeout(() => { loadProfile(s.user.id); }, 0);
      } else {
        setProfile(null);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) loadProfile(data.session.user.id).finally(() => setLoading(false));
      else setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, profile, refreshProfile, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
