import { createFileRoute } from "@tanstack/react-router";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/nutricao")({
  component: () => (
    <AuthGate>
      <AppShell>
        <h1 className="text-3xl font-display font-bold mb-2">Nutrição</h1>
        <p className="text-muted-foreground">Em breve — calculadora de TMB, TDEE e macros.</p>
      </AppShell>
    </AuthGate>
  ),
});
