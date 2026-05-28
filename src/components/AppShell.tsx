import { Link, useLocation } from "@tanstack/react-router";
import { Dumbbell, BarChart3, Apple, Settings, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

const baseTabs = [
  { to: "/treino", label: "Treino", icon: Dumbbell },
  { to: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { to: "/nutricao", label: "Nutrição", icon: Apple },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

const adminTab = { to: "/admin", label: "Admin", icon: ShieldCheck } as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { profile } = useAuth();
  const tabs = profile?.isAdmin ? [...baseTabs, adminTab] : baseTabs;
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-6 pb-28 sm:pb-32">{children}</main>
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-sidebar/80">
        <div className={cn("max-w-2xl mx-auto grid", tabs.length === 5 ? "grid-cols-5" : "grid-cols-4")}>
          {tabs.map((t) => {
            const active = pathname.startsWith(t.to);
            const Icon = t.icon;
            return (
              <Link
                key={t.to}
                to={t.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-3 text-xs transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_8px_var(--primary)]")} />
                <span className="font-medium">{t.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
