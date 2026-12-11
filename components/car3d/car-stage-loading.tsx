export function CarStageLoading() {
  return (
    <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="sr-only">Cargando vehículo…</span>
      <div aria-hidden="true" className="h-24 w-3/4 rounded-full bg-gradient-to-r from-accent via-white to-accent motion-safe:animate-pulse" />
    </div>
  );
}
