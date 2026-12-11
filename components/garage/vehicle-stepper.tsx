"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { ArrowLeft, Gauge, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BodyTypePicker, ChassisColorPicker, VehicleTypePicker } from "@/components/garage/vehicle-fields";
import { getCarBodyType, type CarBodyType } from "@/lib/car-body-types";
import { buildCarInput, defaultVehicleName, parseOptionalKm, validateCarBasics } from "@/lib/car-input";
import { CHASSIS_COLORS, type ChassisColor } from "@/lib/chassis-colors";
import { useAuth } from "@/lib/firebase/auth-context";
import { useCarMutations } from "@/lib/hooks/use-car-mutations";
import { cn } from "@/lib/utils";
import { DEFAULT_VEHICLE_TYPE, getVehicleType, type VehicleTypeId } from "@/lib/vehicle-types";

const STEP_COUNT = 4;

export type VehicleStepperMode = "onboarding" | "add";

/**
 * Step-by-step "add a vehicle" flow: type → brand/model/year → km → 3D model,
 * color and name. Used for the first-time onboarding (skippable) and for adding
 * a vehicle from inside the app. Full screen on mobile, a modal on desktop.
 */
export function VehicleStepperDialog({
  open,
  onOpenChange,
  mode = "add",
  onDone,
}: {
  open: boolean;
  /** Closing in "onboarding" mode means the user skipped it. */
  onOpenChange: (open: boolean) => void;
  mode?: VehicleStepperMode;
  /** Called after the vehicle is saved. */
  onDone?: (carId: string) => void;
}) {
  const { user } = useAuth();
  const { addCar, isSaving } = useCarMutations();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [vehicleType, setVehicleType] = useState<VehicleTypeId>(DEFAULT_VEHICLE_TYPE);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [km, setKm] = useState("");
  const [bodyType, setBodyType] = useState<CarBodyType>(getCarBodyType(null).id);
  const [chassisColor, setChassisColor] = useState<ChassisColor>(CHASSIS_COLORS[0].id);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const typeInfo = getVehicleType(vehicleType);
  const onboarding = mode === "onboarding";

  // Every opening starts a fresh draft.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setDirection(1);
    setVehicleType(DEFAULT_VEHICLE_TYPE);
    setBrand("");
    setModel("");
    setYear("");
    setKm("");
    setBodyType(getCarBodyType(null).id);
    setChassisColor(CHASSIS_COLORS[0].id);
    setName("");
    setError(null);
  }, [open]);

  // As a step starts sliding in: focus its first field (steps 2 and 3), else the
  // title, so focus never stays on the step that went away.
  const focusStep = () => {
    const target = firstFieldRef.current ?? titleRef.current;
    target?.focus({ preventScroll: true });
  };

  const pickType = (type: VehicleTypeId) => {
    setVehicleType(type);
    setBodyType(getCarBodyType(bodyType, type).id);
  };

  const go = (to: number) => {
    setError(null);
    setDirection(to > step ? 1 : -1);
    setStep(to);
  };

  const stepError = (): string | null => {
    if (step === 1) return validateCarBasics({ brand, model, year });
    if (step === 2 && parseOptionalKm(km) === null) return "Ingresá un kilometraje válido o dejalo vacío.";
    return null;
  };

  const save = async () => {
    try {
      const input = buildCarInput({
        vehicle_type: vehicleType,
        name,
        brand,
        model,
        year,
        km,
        chassis_color: chassisColor,
        body_type: bodyType,
      });
      const carId = await addCar(input);
      toast.success(input.vehicle_type === "motorcycle" ? "¡Moto agregada!" : "¡Auto agregado!");
      onDone?.(carId);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const message = stepError();
    if (message) {
      setError(message);
      return;
    }
    if (step < STEP_COUNT - 1) go(step + 1);
    else void save();
  };

  const firstName = user?.displayName?.trim().split(/\s+/)[0];
  const headings = [
    {
      title: onboarding ? (firstName ? `¡Hola, ${firstName}!` : "¡Bienvenido a PitStop!") : "Agregar vehículo",
      description: onboarding
        ? "Sumemos tu primer vehículo para seguir sus mantenimientos. ¿Qué manejás?"
        : "¿Qué querés sumar a tu garage?",
    },
    { title: `Tu ${typeInfo.noun}`, description: "Marca, modelo y año." },
    {
      title: "Kilometraje",
      description: "¿Cuántos km tiene hoy? Si no lo sabés, dejalo vacío y lo cargás después.",
    },
    { title: "Hacelo tuyo", description: `Elegí cómo se ve ${typeInfo.article} ${typeInfo.noun} y ponele un nombre.` },
  ];
  const heading = headings[step];

  const offset = reduceMotion ? 0 : 40;
  const slideVariants = {
    enter: (dir: number) => ({ opacity: 0, x: dir * offset }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: dir * -offset }),
  };

  // Onboarding is closed only on purpose ("Saltear" / ✕), never by a stray click or Escape.
  const guardDismiss = onboarding ? (event: Event) => event.preventDefault() : undefined;

  return (
    <Drawer open={open} onOpenChange={onOpenChange} dismissible={false}>
      <DrawerContent fullScreen onInteractOutside={guardDismiss} onEscapeKeyDown={guardDismiss}>
        <DrawerHeader className="gap-3 text-left lg:pr-16">
          <div className="flex items-center gap-3">
            <StepProgress step={step} />
            {onboarding ? (
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="-mr-2 shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
              >
                Saltear
              </button>
            ) : (
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => onOpenChange(false)}
                className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:hidden"
              >
                <XIcon className="size-4" />
              </button>
            )}
          </div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Paso {step + 1} de {STEP_COUNT}
          </p>
          <DrawerTitle ref={titleRef} tabIndex={-1} className="text-2xl font-bold tracking-tight outline-none">
            {heading.title}
          </DrawerTitle>
          <DrawerDescription>{heading.description}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="overflow-x-hidden">
          <form id="vehicle-stepper-form" onSubmit={handleSubmit} noValidate>
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                onAnimationStart={(definition) => {
                  if (definition === "center") focusStep();
                }}
                transition={{ duration: reduceMotion ? 0.12 : 0.2, ease: "easeOut" }}
                className="space-y-4"
              >
                {step === 0 && <VehicleTypePicker value={vehicleType} onChange={pickType} size="lg" legend={null} />}

                {step === 1 && (
                  <>
                    <div className="grid gap-2">
                      <Label htmlFor="stepper-brand">Marca</Label>
                      <Input
                        ref={firstFieldRef}
                        id="stepper-brand"
                        autoComplete="off"
                        placeholder={vehicleType === "motorcycle" ? "Honda" : "Toyota"}
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="stepper-model">Modelo</Label>
                      <Input
                        id="stepper-model"
                        autoComplete="off"
                        placeholder={vehicleType === "motorcycle" ? "CB 300F Twister" : "Corolla"}
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="stepper-year">Año</Label>
                      <Input
                        id="stepper-year"
                        inputMode="numeric"
                        placeholder="2020"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {step === 2 && (
                  <div className="relative">
                    <Gauge className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary" />
                    <Input
                      ref={firstFieldRef}
                      inputMode="numeric"
                      aria-label="Kilometraje actual (opcional)"
                      placeholder="50000"
                      className="h-16 pl-12 text-2xl font-bold tabular-nums"
                      value={km}
                      onChange={(e) => setKm(e.target.value)}
                    />
                  </div>
                )}

                {step === 3 && (
                  <>
                    <BodyTypePicker
                      vehicleType={vehicleType}
                      value={bodyType}
                      color={chassisColor}
                      onChange={setBodyType}
                    />
                    <ChassisColorPicker value={chassisColor} onChange={setChassisColor} />
                    <div className="grid gap-2">
                      <Label htmlFor="stepper-name">
                        Nombre <span className="font-normal text-muted-foreground">(opcional)</span>
                      </Label>
                      <Input
                        id="stepper-name"
                        autoComplete="off"
                        placeholder={defaultVehicleName(brand, model, vehicleType)}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {error && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {error}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </form>
        </DrawerBody>
        <DrawerFooter className="flex-row items-center gap-3 lg:justify-between">
          {step > 0 ? (
            <Button type="button" variant="ghost" size="lg" onClick={() => go(step - 1)} disabled={isSaving}>
              <ArrowLeft /> Atrás
            </Button>
          ) : onboarding ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={() => onOpenChange(false)}
              className="hidden text-muted-foreground lg:inline-flex"
            >
              Saltear por ahora
            </Button>
          ) : (
            <span className="hidden lg:block" />
          )}
          <Button
            type="submit"
            form="vehicle-stepper-form"
            size="lg"
            disabled={isSaving}
            className="flex-1 lg:flex-none lg:min-w-40"
          >
            {step < STEP_COUNT - 1 ? "Siguiente" : isSaving ? "Guardando…" : `Agregar ${typeInfo.noun}`}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

/** Segmented bar: done and current steps in red. */
function StepProgress({ step }: { step: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Progreso"
      aria-valuemin={1}
      aria-valuemax={STEP_COUNT}
      aria-valuenow={step + 1}
      className="flex flex-1 gap-1.5"
    >
      {Array.from({ length: STEP_COUNT }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <span
            className={cn(
              "block h-full rounded-full bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none",
              i <= step ? "translate-x-0" : "-translate-x-full"
            )}
          />
        </span>
      ))}
    </div>
  );
}
