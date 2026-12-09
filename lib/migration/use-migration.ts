"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/firebase/auth-context";
import { queryKeys } from "@/lib/query-keys";
import type { Car } from "@/lib/types";
import { CURRENT_SCHEMA_VERSION, runMigration } from "./run-migration";

type State = { status: "idle" | "running" | "done" } | { status: "error"; message: string };

/**
 * Migrates the selected car to the new data model the first time it is opened.
 * Runs once per car per session; on failure exposes a retry.
 */
export function useCarMigration(car: Car | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>({ status: "idle" });
  const attempted = useRef(new Set<string>());

  const needsMigration = !!car && (car.schema_version ?? 0) < CURRENT_SCHEMA_VERSION;

  const run = useCallback(async () => {
    if (!user || !car) return;
    attempted.current.add(car.id);
    setState({ status: "running" });
    try {
      await runMigration(user.uid, car.id, car.schema_version ?? 0);
      await queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.components.list(car.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.services.list(car.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.list(car.id) });
      setState({ status: "done" });
    } catch (error) {
      console.error("[migration] failed", error);
      const code = (error as { code?: string }).code;
      setState({
        status: "error",
        message:
          code === "permission-denied"
            ? "Firestore rechazó la escritura (permisos). Revisá que las reglas permitan escribir en users/{uid}/cars/**."
            : "No pudimos preparar tus datos. Revisá tu conexión e intentá de nuevo.",
      });
    }
  }, [user, car, queryClient]);

  useEffect(() => {
    if (needsMigration && car && !attempted.current.has(car.id)) {
      void run();
    }
  }, [needsMigration, car, run]);

  return {
    needsMigration,
    isRunning: needsMigration && (state.status === "running" || state.status === "idle"),
    error: needsMigration && state.status === "error" ? state.message : null,
    retry: run,
  };
}
