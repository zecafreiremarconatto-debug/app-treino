import { createFileRoute } from "@tanstack/react-router";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/treino")({
  component: () => (
    <AuthGate>
      <AppShell>
        <h1 className="text-3xl font-display font-bold mb-2">Treino</h1>
        <p className="text-muted-foreground">A tela de execução de treino vem no próximo passo.</p>
        <div className="mt-6 p-6 rounded-2xl border border-dashed border-border text-sm text-muted-foreground">
          Crie seus treinos em <strong className="text-foreground">Ajustes</strong> para começar.
        </div>
      </AppShell>
    </AuthGate>
  ),
});
