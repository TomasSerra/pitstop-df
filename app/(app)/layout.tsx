"use client";

import { Suspense } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { GarageStageProvider } from "@/components/car3d/garage-stage";
import { VehicleStepperDialog } from "@/components/garage/vehicle-stepper";
import { useAuth } from "@/lib/firebase/auth-context";
import { useCar } from "@/lib/hooks/use-car";
import { useOnboarding } from "@/lib/hooks/use-onboarding";
import { useCarMigration } from "@/lib/migration/use-migration";

function MigrationGate({ children }: { children: React.ReactNode }) {
  const { currentCar } = useCar();
  const { isRunning, error, retry } = useCarMigration(currentCar);

  if (isRunning || error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
        <Logo />
        <div className="glass max-w-sm rounded-[28px] p-6">
          {error ? (
            <>
              <p className="font-semibold">No pudimos preparar tu garage</p>
              <p className="mt-1 text-sm text-muted-foreground">{error}</p>
              <Button className="mt-4 w-full" onClick={retry}>
                <RefreshCw /> Reintentar
              </Button>
            </>
          ) : (
            <>
              <Loader2 className="mx-auto size-8 animate-spin text-primary" />
              <p className="mt-3 font-semibold">Preparando tu garage…</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Estamos pasando tus mantenimientos al nuevo formato. Es solo esta vez.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * First-time onboarding: the "add your first vehicle" stepper, shown once to a
 * user with no vehicles. Skipping or finishing it marks it done.
 */
function OnboardingGate() {
  const { user } = useAuth();
  const { cars, isLoading, error } = useCar();
  const { completed, completeOnboarding } = useOnboarding();
  const open = !!user && completed === false && !isLoading && !error && cars.length === 0;

  return (
    <VehicleStepperDialog
      mode="onboarding"
      open={open}
      onOpenChange={(next) => {
        if (!next) completeOnboarding();
      }}
    />
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <MigrationGate>
        <GarageStageProvider>{children}</GarageStageProvider>
      </MigrationGate>
      <OnboardingGate />
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
