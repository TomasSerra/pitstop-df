import { Component, type ReactNode } from "react";
import { getVehicleModelUrl, type CarBodyType } from "@/lib/car-body-types";
import { cn } from "@/lib/utils";
import { useVehicleLoadProgress } from "./vehicle-load-progress";
import styles from "./car-stage-loading.module.css";

export function CarStageLoading({ bodyType, failed = false }: { bodyType?: CarBodyType; failed?: boolean }) {
  const progress = useVehicleLoadProgress(bodyType ? getVehicleModelUrl(bodyType) : undefined);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6">
      <div className="flex w-full max-w-xs flex-col items-center gap-3 text-center text-sm font-medium text-muted-foreground">
        {!failed && (
          <span aria-hidden="true" className={cn("text-primary", styles.cubeSpace)}>
            <span className={styles.cube}>
              <span className={styles.front} />
              <span className={styles.back} />
              <span className={styles.left} />
              <span className={styles.right} />
              <span className={styles.top} />
              <span className={styles.bottom} />
            </span>
          </span>
        )}
        <span role="status">{failed ? "No se pudo cargar el vehículo en 3D. Elegí una sección abajo." : "Cargando vehiculo"}</span>
        {!failed && (
          <span
            role="progressbar"
            aria-label="Descarga del vehículo en 3D"
            aria-valuenow={progress}
            className={cn("relative h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-primary/15 text-primary", styles.track)}
          >
            <span
              className={cn("absolute inset-0 rounded-full bg-primary", styles.indicator)}
              style={{ transform: `translateX(${(progress ?? 0) - 100}%)` }}
            />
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
