import { Component, type ReactNode } from "react";
import type { CarBodyType } from "@/lib/car-body-types";
import { cn } from "@/lib/utils";
import styles from "./car-stage-loading.module.css";

export function CarStageLoading({ failed = false }: { failed?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6">
      <div role="status" className="flex w-full max-w-xs flex-col items-center gap-3 text-center text-sm font-medium text-muted-foreground">
        <span>{failed ? "No se pudo cargar el vehículo en 3D. Elegí una sección abajo." : "Cargando vehículo en 3D…"}</span>
        {!failed && (
          <span aria-hidden="true" className="relative h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-primary/15">
            <span className={cn("absolute inset-y-0 left-0 w-1/3 rounded-full bg-primary", styles.indicator)} />
          </span>
        )}
      </div>
    </div>
  );
}

export class CarStageBoundary extends Component<
  { bodyType: CarBodyType | null; children: ReactNode; onError: () => void },
  { bodyType: CarBodyType | null; failed: boolean }
> {
  state = { bodyType: this.props.bodyType, failed: false };

  static getDerivedStateFromProps({ bodyType }: { bodyType: CarBodyType | null }, state: { bodyType: CarBodyType | null }) {
    if (bodyType !== state.bodyType) return { bodyType, failed: false };
    return null;
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[car3d] vehicle stage failed to load", error);
    this.props.onError();
  }

  render() {
    return this.state.failed ? <CarStageLoading failed /> : this.props.children;
  }
}
