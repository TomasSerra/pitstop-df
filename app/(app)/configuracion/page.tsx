"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { toast } from "sonner";
import {
  Bell,
  Check,
  ChevronRight,
  Info,
  ListChecks,
  LogOut,
  Pencil,
  Plus,
  User,
} from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { VehicleSheet } from "@/components/garage/vehicle-sheet";
import { VehicleStepperDialog } from "@/components/garage/vehicle-stepper";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { auth } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { useCar } from "@/lib/hooks/use-car";
import { useGarage } from "@/lib/hooks/use-garage";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { CAR_BODY_TYPES } from "@/lib/car-body-types";
import { getVehicleType, vehicleName, vehicleTypeOf } from "@/lib/vehicle-types";
import type { Car } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatKm } from "@/lib/utils/format";
import { formatPlate } from "@/lib/vehicle-details";

export default function ConfiguracionPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { currentCar, cars, setCurrentCar, isLoading } = useCar();
  const { settings } = useUserSettings();
  const { components } = useGarage(currentCar, settings);

  const [carDrawer, setCarDrawer] = useState<{ open: boolean; car: Car | null }>({ open: false, car: null });
  const [addCarOpen, setAddCarOpen] = useState(false);
  const unassigned = components.filter((c) => !c.section).length;

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/login");
    } catch {
      toast.error("No se pudo cerrar la sesión");
    }
  };

  return (
    <div className="pb-safe-nav">
      <AppHeader title="Configuración" subtitle="Vehículos, alertas y cuenta" showVehicleSwitcher />

      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 lg:px-8">
        {!isLoading && !currentCar && (
          <div className="glass flex flex-col items-center gap-3 rounded-[32px] px-6 py-10 text-center">
            <p className="text-lg font-bold">Todavía no agregaste tu vehículo</p>
            <Button size="lg" onClick={() => setAddCarOpen(true)}>
              <Plus className="size-4" /> Agregar mi vehículo
            </Button>
          </div>
        )}

        {/* Quick links */}
        {currentCar && (
          <Group>
            <RowLink
              href="/configuracion/migracion"
              icon={ListChecks}
              title="Organizar componentes"
              subtitle={
                unassigned
                  ? `${unassigned} sin sección asignada`
                  : "Revisá en qué sección está cada componente"
              }
              badge={unassigned || undefined}
            />
          </Group>
        )}

        {/* Cars */}
        {cars.length > 0 && (
          <section className="space-y-2">
            <SectionTitle
              action={
                <button
                  type="button"
                  onClick={() => setAddCarOpen(true)}
                  className="flex items-center gap-1 rounded-full text-sm font-semibold text-primary transition-opacity hover:opacity-75 active:opacity-60"
                >
                  <Plus className="size-4" /> Agregar
                </button>
              }
            >
              Mis vehículos
            </SectionTitle>
            <Group>
              {cars.map((car) => {
                const selected = car.id === currentCar?.id;
                return (
                  <div key={car.id} className="flex items-center gap-3 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => !selected && setCurrentCar(car.id)}
                      className="group flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                          selected ? "border-primary bg-primary text-white" : "border-muted-foreground/30 transition-colors group-hover:border-primary/60"
                        )}
                      >
                        {selected && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{vehicleName(car)}</span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {[
                            getVehicleType(vehicleTypeOf(car)).label,
                            car.plate && formatPlate(car.plate),
                            formatKm(car.current_km ?? 0),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Editar ${vehicleName(car)}`}
                      onClick={() => setCarDrawer({ open: true, car })}
                      className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/70 hover:text-foreground active:bg-white/80"
                    >
                      <Pencil className="size-4" />
                    </button>
                  </div>
                );
              })}
            </Group>
          </section>
        )}

        <AlertSettings />

        {/* Account */}
        <section className="space-y-2">
          <SectionTitle>Cuenta</SectionTitle>
          <Group>
            <div className="flex items-center gap-3 px-4 py-3">
              <RowIcon icon={User} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{user?.displayName || "Tu cuenta"}</p>
                <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 px-4 py-3 text-left font-semibold text-destructive transition-colors hover:bg-white/50 active:bg-white/70"
            >
              <RowIcon icon={LogOut} tone="danger" />
              Cerrar sesión
            </button>
          </Group>
        </section>

        <Credits />
      </div>

      {carDrawer.car && (
        <VehicleSheet
          open={carDrawer.open}
          onOpenChange={(open) => setCarDrawer((s) => ({ ...s, open }))}
          // The live one, so edits show at once. Once deleted, the last one while the sheet closes.
          car={cars.find((c) => c.id === carDrawer.car?.id) ?? carDrawer.car}
        />
      )}
      <VehicleStepperDialog open={addCarOpen} onOpenChange={setAddCarOpen} />
    </div>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{children}</h2>
      {action}
    </div>
  );
}

function Group({ children }: { children: React.ReactNode }) {
  return <div className="glass divide-y divide-black/5 overflow-hidden rounded-[24px]">{children}</div>;
}

function RowIcon({ icon: Icon, tone = "brand" }: { icon: React.ElementType; tone?: "brand" | "danger" }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-xl",
        tone === "brand" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
      )}
    >
      <Icon className="size-[18px]" />
    </span>
  );
}

function RowLink({
  href,
  icon,
  title,
  subtitle,
  badge,
}: {
  href: string;
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  badge?: number;
}) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/50 active:bg-white/70">
      <RowIcon icon={icon} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{title}</p>
        {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {badge ? (
        <span className="btn-red flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold text-white">
          {badge}
        </span>
      ) : null}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function AlertSettings() {
  const { settings, updateSettingsAsync, isUpdating } = useUserSettings();
  const [km, setKm] = useState(String(settings.critical_km));
  const [days, setDays] = useState(String(settings.critical_days));

  useEffect(() => {
    setKm(String(settings.critical_km));
    setDays(String(settings.critical_days));
  }, [settings.critical_km, settings.critical_days]);

  const kmN = parseInt(km.replace(/\D/g, ""), 10);
  const daysN = parseInt(days.replace(/\D/g, ""), 10);
  const valid = Number.isFinite(kmN) && kmN > 0 && Number.isFinite(daysN) && daysN > 0;
  const changed = kmN !== settings.critical_km || daysN !== settings.critical_days;

  const save = async () => {
    if (!valid) return;
    try {
      await updateSettingsAsync({ critical_km: kmN, critical_days: daysN });
      toast.success("Alertas actualizadas");
    } catch {
      toast.error("No se pudieron guardar las alertas");
    }
  };

  return (
    <section className="space-y-2">
      <SectionTitle>Alertas</SectionTitle>
      <div className="glass space-y-4 rounded-[24px] p-4">
        <div className="flex gap-3">
          <RowIcon icon={Bell} />
          <p className="text-sm text-muted-foreground">
            Un componente se marca como <span className="font-semibold text-foreground">próximo</span> cuando le faltan
            menos de estos km o días para el cambio.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label htmlFor="critical-km">Kilómetros</Label>
            <Input id="critical-km" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="critical-days">Días</Label>
            <Input id="critical-days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
        </div>
        {changed && (
          <Button className="w-full" onClick={save} disabled={!valid || isUpdating}>
            {isUpdating ? "Guardando…" : "Guardar alertas"}
          </Button>
        )}
      </div>
    </section>
  );
}

const LICENSE_URLS: Record<(typeof CAR_BODY_TYPES)[number]["credit"]["license"], string> = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-NC-SA 4.0": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  "Sketchfab Standard": "https://sketchfab.com/licenses",
};

function Credits() {
  return (
    <Drawer>
      <Group>
        <DrawerTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-4 py-3 text-left font-semibold transition-colors hover:bg-white/50 active:bg-white/70"
          >
            <RowIcon icon={Info} />
            <span className="flex-1">Créditos</span>
            <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
          </button>
        </DrawerTrigger>
      </Group>
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader>
          <DrawerTitle>Créditos</DrawerTitle>
        </DrawerHeader>
        <DrawerBody className="space-y-3 text-sm text-muted-foreground">
          {CAR_BODY_TYPES.map(({ id, credit }) => (
            <p key={id}>
              Modelo 3D:{" "}
              <a href={credit.url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">
                “{credit.title}”
              </a>{" "}
              de {credit.author} (
              <a href={LICENSE_URLS[credit.license]} target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">
                {credit.license}
              </a>
              ). {"adaptation" in credit ? credit.adaptation : "Optimizado, recoloreado y con piezas animadas."}
            </p>
          ))}
          <p>
            Íconos 3D:{" "}
            <a href="https://www.thiings.co" target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">
              thiings.co
            </a>{" "}
            e ilustraciones personalizadas de Pitstop DF.
          </p>
          <p>Íconos de interfaz: Lucide.</p>
        </DrawerBody>
        <DrawerFooter className="lg:hidden">
          <DrawerClose asChild>
            <Button variant="outline">Cerrar</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
