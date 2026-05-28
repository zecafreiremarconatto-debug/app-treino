import { createFileRoute } from "@tanstack/react-router";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/dashboard")({
  component: () => (
    <AuthGate>
      <AppShell>
        <h1 className="text-3xl font-display font-bold mb-2">Dashboard</h1>
        <p className="text-muted-foreground">Em breve — gráficos de peso, composição e cargas.</p>
      </AppShell>
    </AuthGate>
  ),
});
