"use client";

export function StatusLegend() {
  return (
    <div className="mt-4 flex gap-4 border-t border-border pt-4 text-xs">
      <div className="flex items-center gap-1.5">
        <div className="h-2 w-2 rounded-full bg-green-500" />
        <span className="text-muted-foreground">Completado</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="h-2 w-2 rounded-full bg-blue-500" />
        <span className="text-muted-foreground">Próximo</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="h-2 w-2 rounded-full bg-destructive" />
        <span className="text-muted-foreground">Vencido</span>
      </div>
    </div>
  );
}
