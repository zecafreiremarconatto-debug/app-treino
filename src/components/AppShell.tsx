import { Link, useLocation } from "@tanstack/react-router";
import { Dumbbell, BarChart3, Apple, Settings, ShieldCheck, Users, BookOpen, ListChecks } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

const alunoTabs = [
  { to: "/treino", label: "Treino", icon: Dumbbell },
  { to: "/biblioteca", label: "Biblioteca", icon: BookOpen },
  { to: "/treinos-prontos", label: "Prontos", icon: ListChecks },
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/nutricao", label: "Nutrição", icon: Apple },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

const personalTabs = [
  { to: "/alunos", label: "Alunos", icon: Users },
  { to: "/treino", label: "Treino", icon: Dumbbell },
  { to: "/biblioteca", label: "Biblioteca", icon: BookOpen },
  { to: "/treinos-prontos", label: "Prontos", icon: ListChecks },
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
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-6 pb-28 sm:pb-32">{children}</main>
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-sidebar/80">
        <div className="max-w-2xl mx-auto overflow-x-auto">
          <div className="flex min-w-full">
            {tabs.map((t) => {
              const active = pathname === t.to || (t.to !== "/" && pathname.startsWith(t.to));
              const Icon = t.icon;
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  className={cn(
                    "flex-1 min-w-[64px] flex flex-col items-center justify-center gap-1 py-3 text-[10px] transition-colors",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_8px_var(--primary)]")} />
                  <span className="font-medium">{t.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
