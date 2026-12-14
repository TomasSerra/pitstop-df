import { useSyncExternalStore } from "react";

const progressByUrl = new Map<string, number>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function reportVehicleLoadProgress(url: string, percent: number) {
  if (percent <= (progressByUrl.get(url) ?? -1)) return;

  progressByUrl.set(url, percent);
  listeners.forEach((listener) => listener());
}

export function useVehicleLoadProgress(url?: string) {
  return useSyncExternalStore(
    subscribe,
    () => url ? progressByUrl.get(url) : undefined,
    () => undefined,
  );
}
