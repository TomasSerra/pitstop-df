"use client";

import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { CalendarClock, Gauge, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Car, ServiceRecord } from "@/lib/types";
import { useGarageMutations, type GaragePart } from "@/lib/hooks/use-garage";
import { PartIcon, iconKeyForComponent } from "@/lib/part-icons";
import { vehicleTypeOf } from "@/lib/vehicle-types";
import { formatChangeInterval } from "@/lib/utils/change-interval";
import { formatAgo, formatKm, formatMoney, formatRemaining } from "@/lib/utils/format";
import { ProgressBar, StatusPill } from "./status";
import { ServiceFormDrawer } from "./service-form-drawer";
import { ComponentIntervalDrawer } from "./component-interval-drawer";

const fmtDate = (d: string) => format(parseISO(d), "d MMM yyyy", { locale: es });

const HISTORY_LIST = "relative space-y-2 pl-5 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-0.5 before:rounded-full before:bg-primary/20";
const HISTORY_MARKER = "absolute -left-5 top-4 size-3.5 rounded-full border-2 border-white shadow";
const HISTORY_CARD = "glass w-full rounded-[18px] p-3 text-left";

function Stat({ icon: Icon, label, value, sub }: {
  icon: typeof Gauge;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="tile-3d flex-1 rounded-[20px] p-3">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {label}
      </div>
      <div className="mt-1 text-base font-bold leading-tight">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function ComponentHistorySkeleton() {
  return (
    <>
      <p role="status" className="sr-only">Cargando historial de la pieza…</p>
      <ol aria-hidden="true" className={HISTORY_LIST}>
        <li className="relative">
          <span className={`${HISTORY_MARKER} bg-primary/20`} />
          <div className={HISTORY_CARD}>
            <div className="flex h-6 items-center justify-between gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-16" />
            </div>
            <div className="flex h-5 items-center"><Skeleton className="h-3 w-32" /></div>
          </div>
        </li>
      </ol>
    </>
  );
}

export function ComponentDetailSkeleton({ hasProgress, hasLastChange }: {
  hasProgress: boolean;
  hasLastChange: boolean;
}) {
  const statValue = <span className="flex h-5 items-center"><Skeleton className="h-4 w-24 max-w-full" /></span>;
  const statSub = <span className="flex h-4 items-center"><Skeleton className="h-3 w-20 max-w-full" /></span>;

  return (
    <div className="space-y-5">
      <p role="status" className="sr-only">Cargando pieza…</p>
      <div aria-hidden="true" className="space-y-5">
        <div className="flex items-start gap-4">
          <Skeleton className="size-20 shrink-0 rounded-[24px]" />
          <div className="min-w-0 flex-1 pt-1">
            <div className="flex h-9 items-center justify-between gap-2">
              <Skeleton className="h-5 w-40 max-w-full" />
              <Skeleton className="h-4 w-5 shrink-0" />
            </div>
            {hasLastChange && <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-28" /></div>}
            <div className="mt-2 flex h-6 items-center"><Skeleton className="h-5 w-20 rounded-full" /></div>
          </div>
        </div>
        <div className="flex gap-3">
          <Stat icon={Gauge} label="Último cambio" value={statValue} sub={hasLastChange ? statSub : undefined} />
          <Stat icon={CalendarClock} label="Próximo cambio" value={statValue} sub={statSub} />
        </div>
        {hasProgress && <Skeleton className="h-2 w-full rounded-full" />}
        <Button size="lg" className="w-full" disabled><Plus /> Registrar cambio</Button>
      </div>
      <section>
        <h3 className="mb-2 font-semibold">Historial</h3>
        <ComponentHistorySkeleton />
      </section>
    </div>
  );
}

/** "Ficha" of a component: status, history and actions. Its own data goes in `ComponentSpecsCard`. */
export function ComponentDetail({
  car,
  component,
  services,
  historyLoading,
  historyError,
  onRetryHistory,
  onDeleted,
}: {
  car: Car;
  component: GaragePart;
  services: ServiceRecord[];
  historyLoading: boolean;
  historyError: boolean;
  onRetryHistory: () => void;
  onDeleted: () => void;
}) {
  const { deleteComponent } = useGarageMutations(car);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceRecord | null>(null);
  const [intervalOpen, setIntervalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const history = useMemo(
    () =>
      services
        .filter((s) => s.component_id === component.id)
        .sort((a, b) => b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0)),
    [services, component.id]
  );
  const totalCost = history.reduce((sum, s) => sum + (s.cost ?? 0), 0);

  const info = component.statusInfo;
  const model = [component.brand, component.model].filter(Boolean).join(" ");
  const next = formatRemaining(info.kmRemaining, info.daysRemaining);
  const nextExact = [
    component.next_due_km ? formatKm(component.next_due_km) : null,
    component.next_due_date ? fmtDate(component.next_due_date) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const timeInterval = component.interval_time ??
    (component.interval_days ? { amount: component.interval_days, unit: "day" } as const : null);
  const interval = [
    component.interval_km ? `cada ${formatKm(component.interval_km)}` : null,
    timeInterval ? `cada ${formatChangeInterval(timeInterval)}` : null,
  ]
    .filter(Boolean)
    .join(" o ");

  const isCatalog = !!component.catalog_id;
  const handleDelete = async () => {
    try {
      await deleteComponent(component.id);
      toast.success(isCatalog ? `Datos de ${component.name} borrados` : `${component.name} eliminado`);
      onDeleted();
    } catch {
      toast.error("No se pudo eliminar");
    }
  };

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="flex items-start gap-4">
        <PartIcon
          iconKey={iconKeyForComponent(component, vehicleTypeOf(car))}
          size="lg"
        />
        <div className="min-w-0 flex-1 pt-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-2xl font-bold leading-tight">{component.name}</h2>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Más opciones" className="-mr-2 -mt-1" disabled={historyLoading || historyError}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setIntervalOpen(true)}>
                  <Pencil /> Editar intervalo
                </DropdownMenuItem>
                {!component.virtual && (
                  <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
                    <Trash2 /> {isCatalog ? "Borrar datos" : "Eliminar"}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {historyLoading && !component.virtual ? (
            <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-28" /></div>
          ) : model && <p className="text-sm font-medium text-primary">{model}</p>}
          <div className="mt-2">
            <StatusPill status={info.status} />
          </div>
        </div>
      </div>

      {/* Status */}
      <div className="flex gap-3">
        <Stat
          icon={Gauge}
          label="Último cambio"
          value={
            info.kmSince !== null
              ? `Hace ${formatKm(info.kmSince)}`
              : formatAgo(info.daysSince) ?? "Sin registros"
          }
          sub={component.last_service_date ? fmtDate(component.last_service_date) : null}
        />
        <Stat
          icon={CalendarClock}
          label="Próximo cambio"
          value={next ? next.replace(/^en /, "En ") : "Sin definir"}
          sub={nextExact || (interval ? `Se cambia ${interval}` : "Definí un intervalo")}
        />
      </div>
      {info.progress !== null && <ProgressBar info={info} className="h-2" />}

      <Button size="lg" className="w-full" disabled={historyLoading || historyError} onClick={() => setServiceOpen(true)}>
        <Plus /> Registrar cambio
      </Button>

      {/* History */}
      <section aria-busy={historyLoading}>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-semibold">Historial</h3>
          {totalCost > 0 && <span className="text-sm text-muted-foreground">Total {formatMoney(totalCost)}</span>}
        </div>
        {historyLoading ? (
          <ComponentHistorySkeleton />
        ) : historyError ? (
          <div className="glass rounded-[20px] p-4 text-center text-sm text-muted-foreground">
            <p>No se pudo cargar el historial de la pieza.</p>
            <Button type="button" variant="ghost" onClick={onRetryHistory}>Reintentar</Button>
          </div>
        ) : history.length === 0 ? (
          <p className="glass rounded-[20px] p-4 text-center text-sm text-muted-foreground">
            Todavía no hay cambios registrados.
          </p>
        ) : (
          <ol className={HISTORY_LIST}>
            {history.map((s, i) => (
              <li key={s.id} className="relative">
                <span
                  className={`${HISTORY_MARKER} ${i === 0 ? "bg-primary" : "bg-primary/35"}`}
                />
                <button
                  type="button"
                  onClick={() => setEditingService(s)}
                  className={`${HISTORY_CARD} transition active:scale-[0.99]`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">{fmtDate(s.date)}</p>
                    {s.km !== null && <p className="text-sm font-medium text-muted-foreground">{formatKm(s.km)}</p>}
                  </div>
                  {(s.brand || s.model || s.cost !== null) && (
                    <p className="text-sm text-muted-foreground">
                      {[[s.brand, s.model].filter(Boolean).join(" "), s.cost !== null ? formatMoney(s.cost) : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {s.notes && <p className="mt-1 line-clamp-2 text-sm">{s.notes}</p>}
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <ServiceFormDrawer open={serviceOpen} onOpenChange={setServiceOpen} car={car} component={component} />
      <ServiceFormDrawer
        open={!!editingService}
        onOpenChange={(o) => !o && setEditingService(null)}
        car={car}
        component={component}
        service={editingService}
      />
      <ComponentIntervalDrawer
        open={intervalOpen}
        onOpenChange={setIntervalOpen}
        car={car}
        component={component}
        hasHistory={history.length > 0}
      />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isCatalog ? `¿Borrar los datos de ${component.name}?` : `¿Eliminar ${component.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isCatalog
                ? `Se borran sus datos, su intervalo y ${history.length} registros de historial. La pieza sigue en la lista. No se puede deshacer.`
                : `Se borran también sus ${history.length} registros de historial. No se puede deshacer.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="btn-red">
              {isCatalog ? "Borrar" : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
