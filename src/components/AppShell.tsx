import { Link, useLocation } from "@tanstack/react-router";
import { Dumbbell, BarChart3, Apple, Settings, ShieldCheck, Users, BookOpen, ListChecks } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { TreinoEmAndamentoBanner } from "@/components/TreinoEmAndamentoBanner";


const alunoTabs = [
  { to: "/treino", label: "Meu Treino", icon: Dumbbell },
  { to: "/biblioteca", label: "Treinos", icon: BookOpen },
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/nutricao", label: "Nutrição", icon: Apple },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

const personalTabs = [
  { to: "/alunos", label: "Alunos", icon: Users },
  { to: "/treino", label: "Meu Treino", icon: Dumbbell },
  { to: "/biblioteca", label: "Treinos", icon: BookOpen },
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

const adminExtra = { to: "/admin", label: "Admin", icon: ShieldCheck } as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { profile } = useAuth();
  const base = profile?.role === "personal" ? personalTabs : alunoTabs;
  const tabs = profile?.isAdmin ? [...alunoTabs, adminExtra] : base;
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-6 pb-32 sm:pb-36">{children}</main>
      <TreinoEmAndamentoBanner />
      <nav className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none">

        <div className="max-w-2xl mx-auto overflow-x-auto pointer-events-auto rounded-2xl border border-border/70 bg-sidebar/85 backdrop-blur-xl shadow-[0_10px_40px_-10px_rgb(0,0,0,0.9)]">
          <div className="flex min-w-full">
            {tabs.map((t) => {
              const active = pathname === t.to || pathname.startsWith(t.to + "/");
              const Icon = t.icon;
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  className={cn(
                    "relative flex-1 min-w-[64px] flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] uppercase tracking-wider transition-colors",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && <span className="absolute top-0 h-[3px] w-8 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />}
                  <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_8px_var(--primary)]")} />
                  <span className="font-bold">{t.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
