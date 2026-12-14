"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Transaction,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/lib/firebase/config";
import { readVehicleFields } from "@/lib/firebase/read-vehicle-fields";
import { useAuth } from "@/lib/firebase/auth-context";
import { queryKeys } from "@/lib/query-keys";
import type {
  Car,
  CarComponent,
  NewComponent,
  NewService,
  ServiceRecord,
  UserSettings,
} from "@/lib/types";
import {
  compareUrgency,
  recalculateComponentDue,
  deriveServiceFields,
  getComponentStatus,
  latestService,
} from "@/lib/utils/component-status";
import { currentSection, withInstalledPart, type ComponentWithStatus, type GaragePart } from "@/lib/garage-parts";
import { vehicleTypeOf } from "@/lib/vehicle-types";
import { isComponentAvailable } from "@/lib/vehicle-switch";
import type { SectionId } from "@/lib/sections";

const carPath = (uid: string, carId: string) => ["users", uid, "cars", carId] as const;

const COMPONENT_SUMMARY_FIELDS = [
  "section", "name", "catalog_id", "interval_km", "interval_days", "interval_time",
  "last_service_date", "last_service_km", "next_due_km", "next_due_date",
] as const;

function normalizeComponentSummary(
  id: string,
  data: Record<string, unknown>
): Pick<CarComponent, "id" | (typeof COMPONENT_SUMMARY_FIELDS)[number]> {
  return {
    id,
    section: currentSection(
      (data.section as CarComponent["section"]) ?? null,
      (data.name as string) ?? "",
      (data.catalog_id as string) ?? null
    ),
    name: (data.name as string) ?? "Sin nombre",
    catalog_id: (data.catalog_id as string) ?? null,
    interval_km: (data.interval_km as number) ?? null,
    interval_days: (data.interval_days as number) ?? null,
    interval_time: (data.interval_time as CarComponent["interval_time"]) ?? null,
    last_service_date: (data.last_service_date as string) ?? null,
    last_service_km: (data.last_service_km as number) ?? null,
    next_due_km: (data.next_due_km as number) ?? null,
    next_due_date: (data.next_due_date as string) ?? null,
  };
}

function normalizeComponent(id: string, data: Record<string, unknown>): CarComponent {
  return {
    ...normalizeComponentSummary(id, data),
    brand: (data.brand as string) ?? null,
    model: (data.model as string) ?? null,
    icon: (data.icon as string) ?? null,
    specs: Array.isArray(data.specs) ? (data.specs as CarComponent["specs"]) : [],
    legacy_ids: (data.legacy_ids as string[]) ?? undefined,
  };
}

function normalizeService(id: string, data: Record<string, unknown>): ServiceRecord {
  return {
    id,
    component_id: data.component_id as string,
    section:
      data.component_id === "cat_filtro_habitaculo"
        ? "motor"
        : ((data.section as ServiceRecord["section"]) ?? null),
    date: data.date as string,
    km: (data.km as number) ?? null,
    brand: (data.brand as string) ?? null,
    model: (data.model as string) ?? null,
    cost: (data.cost as number) ?? null,
    notes: (data.notes as string) ?? null,
    legacy_maintenance_id: (data.legacy_maintenance_id as string) ?? undefined,
  };
}

async function fetchComponents(uid: string, carId: string): Promise<CarComponent[]> {
  const snap = await getDocs(collection(db, ...carPath(uid, carId), "components"));
  return snap.docs
    .filter((d) => d.data().archived !== true)
    .map((d) => normalizeComponent(d.id, d.data()))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

async function fetchServices(uid: string, carId: string): Promise<ServiceRecord[]> {
  const snap = await getDocs(
    query(collection(db, ...carPath(uid, carId), "services"), orderBy("date", "desc"))
  );
  return snap.docs
    .filter((d) => d.data().archived !== true)
    .map((d) => normalizeService(d.id, d.data()));
}

export type { ComponentWithStatus, GaragePart } from "@/lib/garage-parts";

function componentSummaryOptions(user: User | null, carId: string) {
  return {
    queryKey: queryKeys.components.summary(carId, user?.uid ?? ""),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const rows = await readVehicleFields(user!, carId, "components", [...COMPONENT_SUMMARY_FIELDS, "archived"], signal);
      return rows.filter(({ fields }) => fields.archived !== true).map(({ id, fields }) => ({
        component: normalizeComponentSummary(id, fields),
        storedSection: fields.section,
      }));
    },
    staleTime: 2 * 60 * 1000,
  };
}

export function useGarageSummary(car: Car | null, settings: UserSettings) {
  const { user } = useAuth();
  const vehicleType = vehicleTypeOf(car);
  const currentKm = car?.current_km ?? 0;
  const summary = useQuery({
    ...componentSummaryOptions(user, car?.id ?? ""),
    enabled: !!user && !!car && (car.schema_version ?? 0) >= 2,
  });
  return useMemo(
    () => summary.data?.map(({ component }) => component)
      .filter((component) => isComponentAvailable(component, vehicleType))
      .sort((a, b) => a.name.localeCompare(b.name, "es"))
      .map((component) => ({ ...component, statusInfo: getComponentStatus(component, currentKm, settings) }))
      .sort((a, b) => compareUrgency(a.statusInfo, b.statusInfo)),
    [summary.data, currentKm, settings, vehicleType]
  );
}

async function fetchComponentServices(uid: string, carId: string, ids: string[]) {
  // Firestore allows up to 30 values per 'in'. Use the single-field index.
  const requests = [];
  for (let start = 0; start < ids.length; start += 30) {
    requests.push(getDocs(query(
      collection(db, ...carPath(uid, carId), "services"),
      where("component_id", "in", ids.slice(start, start + 30))
    )));
  }
  const snapshots = await Promise.all(requests);
  return snapshots.flatMap((snap) => snap.docs)
    .flatMap((doc) => {
      const data = doc.data();
      return data.archived === true || typeof data.date !== "string" ? [] : [normalizeService(doc.id, data)];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || Number(a.id < b.id) - Number(a.id > b.id));
}

/** Full records for the open section or a standalone link to one component. */
export function useGarageSection(
  car: Car | null,
  settings: UserSettings,
  section: SectionId | null,
  componentId: string | null
) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const uid = user?.uid ?? "";
  const carId = car?.id ?? "";
  const enabled = !!user && !!car && (car.schema_version ?? 0) >= 2;
  const vehicleType = vehicleTypeOf(car);
  const currentKm = car?.current_km ?? 0;
  const records = useQuery({
    queryKey: queryKeys.components.section(carId, uid, section ?? ""),
    queryFn: async () => {
      const ref = collection(db, ...carPath(uid, carId), "components");
      const snapshot = await getDocs(query(ref, where("section", "==", section)));
      return snapshot.docs.flatMap((snap) => {
        const data = snap.data();
        if (data.archived === true) return [];
        const component = normalizeComponent(snap.id, data);
        return component.section === section ? [component] : [];
      });
    },
    enabled: enabled && !!section,
  });
  // Old cabin filters may still be stored under Eléctrico.
  const legacy = useQuery({
    queryKey: [...queryKeys.components.section(carId, uid, "motor"), "legacy"] as const,
    queryFn: async () => {
      const rows = await queryClient.fetchQuery(componentSummaryOptions(user, carId));
      const ref = collection(db, ...carPath(uid, carId), "components");
      const snapshots = await Promise.all(rows
        .filter(({ component, storedSection }) => component.section === "motor" && storedSection !== "motor")
        .map(({ component }) => getDoc(doc(ref, component.id))));
      return snapshots.flatMap((snap) => {
        const data = snap.data();
        if (!data || data.archived === true) return [];
        const component = normalizeComponent(snap.id, data);
        return component.section === "motor" ? [component] : [];
      });
    },
    enabled: enabled && section === "motor",
  });
  const sectionRecords = useMemo(() => {
    const byId = new Map((records.data ?? []).map((component) => [component.id, component]));
    if (section === "motor") {
      for (const component of legacy.data ?? []) {
        if (!byId.has(component.id)) byId.set(component.id, component);
      }
    }
    return [...byId.values()].filter((component) => isComponentAvailable(component, vehicleType));
  }, [records.data, legacy.data, section, vehicleType]);
  const needsFallback = !!componentId && !records.isLoading &&
    !sectionRecords.some((component) => component.id === componentId);
  const fallback = useQuery({
    queryKey: queryKeys.components.detail(carId, uid, componentId ?? ""),
    queryFn: async () => {
      const snapshot = await getDoc(doc(db, ...carPath(uid, carId), "components", componentId!));
      const data = snapshot.data();
      return data && data.archived !== true ? [normalizeComponent(snapshot.id, data)] : [];
    },
    enabled: enabled && needsFallback,
  });
  const available = useMemo(() => {
    const direct = needsFallback ? fallback.data?.[0] : undefined;
    return (direct && isComponentAvailable(direct, vehicleType)
      ? [...sectionRecords, direct]
      : [...sectionRecords]).sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [sectionRecords, needsFallback, fallback.data, vehicleType]);
  const ids = useMemo(() => available.map(({ id }) => id).sort(), [available]);
  const history = useQuery({
    queryKey: queryKeys.services.forComponents(carId, uid, ids),
    queryFn: () => fetchComponentServices(uid, carId, ids),
    enabled: enabled && ids.length > 0,
  });
  const components = useMemo(
    () => withInstalledPart(available, history.data ?? [])
      .map((component) => ({ ...component, statusInfo: getComponentStatus(component, currentKm, settings) }))
      .sort((a, b) => compareUrgency(a.statusInfo, b.statusInfo)),
    [available, history.data, currentKm, settings]
  );
  return {
    components,
    services: history.data ?? [],
    isLoading: records.isLoading || (needsFallback && fallback.isLoading),
    historyLoading: history.isLoading,
    error: needsFallback && fallback.error && !fallback.data
      ? fallback.error
      : records.data === undefined && !available.some(({ id }) => id === componentId) ? records.error : null,
    legacyLoading: section === "motor" && legacy.isLoading,
    legacyError: section === "motor" && legacy.data === undefined ? legacy.error : null,
    retryLegacy: legacy.refetch,
    retryHistory: history.refetch,
    historyError: history.data === undefined ? history.error : null,
  };
}

/**
 * Components and service history of a vehicle, plus derived status. Items
 * that don't exist in the vehicle's type are left out.
 * Both lists are cached per vehicle with React Query.
 */
export function useGarage(car: Car | null, settings?: UserSettings, active = true) {
  const { user } = useAuth();
  const carId = car?.id ?? "";
  const enabled = active && !!user && !!car && (car.schema_version ?? 0) >= 2;

  const componentsQuery = useQuery({
    queryKey: queryKeys.components.list(carId),
    queryFn: () => fetchComponents(user!.uid, carId),
    enabled,
  });

  const servicesQuery = useQuery({
    queryKey: queryKeys.services.list(carId),
    queryFn: () => fetchServices(user!.uid, carId),
    enabled,
  });

  const vehicleType = vehicleTypeOf(car);
  // Items of another vehicle type stay stored but hidden (see lib/vehicle-switch.ts).
  const components = useMemo(
    () =>
      withInstalledPart(
        (componentsQuery.data ?? []).filter((c) => isComponentAvailable(c, vehicleType)),
        servicesQuery.data ?? []
      ),
    [componentsQuery.data, servicesQuery.data, vehicleType]
  );
  const services = useMemo(() => {
    const hidden = new Set(
      (componentsQuery.data ?? []).filter((c) => !isComponentAvailable(c, vehicleType)).map((c) => c.id)
    );
    return (servicesQuery.data ?? []).filter((s) => !hidden.has(s.component_id));
  }, [componentsQuery.data, servicesQuery.data, vehicleType]);
  const currentKm = car?.current_km ?? 0;

  const withStatus: ComponentWithStatus[] = useMemo(
    () =>
      components
        .map((c) => ({ ...c, statusInfo: getComponentStatus(c, currentKm, settings) }))
        .sort((a, b) => compareUrgency(a.statusInfo, b.statusInfo)),
    [components, currentKm, settings]
  );

  return {
    components: withStatus,
    services,
    isLoading: enabled && (componentsQuery.isLoading || servicesQuery.isLoading),
    error: componentsQuery.error ?? servicesQuery.error,
  };
}

/** Persistable fields of a component (drops id and UI-only fields). */
function toComponentDoc(c: CarComponent): NewComponent {
  return {
    section: c.section,
    name: c.name,
    icon: c.icon,
    catalog_id: c.catalog_id ?? null,
    specs: c.specs,
    interval_km: c.interval_km,
    interval_days: c.interval_days,
    interval_time: c.interval_time ?? null,
    last_service_date: c.last_service_date,
    last_service_km: c.last_service_km,
    next_due_km: c.next_due_km,
    next_due_date: c.next_due_date,
  };
}

function cleanUndefined<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/** Mutations for components and services of a car. */
export function useGarageMutations(car: Car | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const carId = car?.id ?? "";

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.components.list(carId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.services.list(carId) });
  };

  const requireCtx = () => {
    if (!user || !car) throw new Error("No hay un auto seleccionado");
    return { uid: user.uid, car };
  };

  const loadComponent = async (transaction: Transaction, uid: string, id: string) => {
    const ref = doc(db, ...carPath(uid, carId), "components", id);
    const snapshot = await transaction.get(ref);
    const data = snapshot.data();
    if (data?.archived === true) throw new Error("El componente está archivado");
    return { ref, component: data ? normalizeComponent(id, data) : null };
  };

  // The web SDK only supports document reads in a transaction. Read the
  // component first: every service mutation writes it, so concurrent changes
  // invalidate that read and Firestore retries with fresh history.
  const loadServices = (uid: string, id: string) =>
    getDocsFromServer(
      query(collection(db, ...carPath(uid, carId), "services"), where("component_id", "==", id))
    );

  const bumpCarKm = async (transaction: Transaction, uid: string, km: number | null) => {
    const ref = doc(db, ...carPath(uid, carId));
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("Auto no encontrado");
    const bumpedKm = km !== null && km > snapshot.get("current_km");
    return { ref, bumpedKm };
  };

  const addComponent = useMutation({
    mutationFn: async ({ data, id }: { data: NewComponent; id?: string }) => {
      const { uid } = requireCtx();
      const components = collection(db, ...carPath(uid, carId), "components");
      const ref = id ? doc(components, id) : doc(components);
      await runTransaction(db, async (transaction) => {
        if (id && (await transaction.get(ref)).exists()) {
          throw new Error("La pieza ya está registrada. Volvé a abrirla para editarla.");
        }
        transaction.set(ref, {
          ...data,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      });
      return ref.id;
    },
    onSuccess: invalidate,
  });

  const updateComponent = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<NewComponent> }) => {
      const { uid } = requireCtx();
      await runTransaction(db, async (transaction) => {
        const { ref, component } = await loadComponent(transaction, uid, id);
        if (!component) throw new Error("Componente no encontrado");

        const section = updates.section;
        if (section !== undefined && section !== component.section) {
          const history = await loadServices(uid, id);
          for (const service of history.docs) {
            transaction.update(service.ref, { section });
          }
        }
        const changes = cleanUndefined(updates);
        transaction.update(ref, {
          ...recalculateComponentDue(component, changes),
          ...changes,
          updated_at: serverTimestamp(),
        });
      });
    },
    onSuccess: invalidate,
  });

  const deleteComponent = useMutation({
    mutationFn: async (id: string) => {
      const { uid } = requireCtx();
      await runTransaction(db, async (transaction) => {
        const { ref, component } = await loadComponent(transaction, uid, id);
        if (!component) return;
        const history = await loadServices(uid, id);
        for (const service of history.docs) transaction.delete(service.ref);
        transaction.delete(ref);
      });
    },
    onSuccess: invalidate,
  });

  const addService = useMutation({
    mutationFn: async ({ data, component: given }: { data: NewService; component?: CarComponent }) => {
      const { uid } = requireCtx();
      const serviceRef = doc(collection(db, ...carPath(uid, carId), "services"));
      return runTransaction(db, async (transaction) => {
        const { ref, component: stored } = await loadComponent(transaction, uid, data.component_id);
        const virtual = given && "virtual" in given && given.virtual === true && given.id === data.component_id
          ? given
          : null;
        const component = stored ?? virtual;
        if (!component) throw new Error("Componente no encontrado");

        const { ref: carRef, bumpedKm } = await bumpCarKm(transaction, uid, data.km);
        const history = await loadServices(uid, component.id);
        const record = { ...data, section: component.section, id: serviceRef.id };
        const services = history.docs
          .filter((d) => d.data().archived !== true)
          .map((d) => normalizeService(d.id, d.data()));
        services.push(record);

        // Use the same date and mileage ordering for the part and its due fields.
        const isLatest = latestService(services)?.id === record.id;
        const fields = {
          ...(isLatest || !stored ? deriveServiceFields(component, services) : {}),
          updated_at: serverTimestamp(),
        };

        transaction.set(serviceRef, { ...data, section: record.section, created_at: serverTimestamp() });
        if (stored) {
          transaction.update(ref, fields);
        } else {
          transaction.set(ref, { ...toComponentDoc(component), ...fields, created_at: serverTimestamp() });
        }
        if (bumpedKm) transaction.update(carRef, { current_km: data.km, updated_at: serverTimestamp() });
        return { id: serviceRef.id, bumpedKm };
      });
    },
    onSuccess: (result) => {
      invalidate();
      if (result.bumpedKm) queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
    },
  });

  const changeService = async (id: string, updates?: Partial<NewService>) => {
    const { uid } = requireCtx();
    const serviceRef = doc(db, ...carPath(uid, carId), "services", id);
    return runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(serviceRef);
      const data = snapshot.data();
      if (!data && !updates) return { bumpedKm: false };
      if (!data || data.archived === true) throw new Error("Registro no encontrado");

      const existing = normalizeService(id, data);
      const { ref, component } = await loadComponent(transaction, uid, existing.component_id);
      const changes = cleanUndefined(updates ?? {});
      if (changes.component_id !== undefined && changes.component_id !== existing.component_id) {
        throw new Error("No se puede mover un registro a otra pieza");
      }
      const updated = { ...existing, ...changes, section: component ? component.section : existing.section };
      const carUpdate = updates ? await bumpCarKm(transaction, uid, updated.km) : null;

      if (component) {
        const history = await loadServices(uid, component.id);
        const services = history.docs
          .filter((d) => d.id !== id && d.data().archived !== true)
          .map((d) => normalizeService(d.id, d.data()));
        if (updates) services.push(updated);
        const latest = latestService(services);
        const changed = (latest?.date ?? null) !== component.last_service_date ||
          (latest?.km ?? null) !== component.last_service_km;
        transaction.update(ref, {
          ...(changed ? deriveServiceFields(component, services) : {}),
          updated_at: serverTimestamp(),
        });
      }
      if (updates) {
        transaction.update(serviceRef, { ...changes, section: updated.section });
      } else {
        transaction.delete(serviceRef);
      }
      if (carUpdate?.bumpedKm) {
        transaction.update(carUpdate.ref, { current_km: updated.km, updated_at: serverTimestamp() });
      }
      return { bumpedKm: carUpdate?.bumpedKm ?? false };
    });
  };

  const updateService = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<NewService> }) => changeService(id, updates),
    onSuccess: (result) => {
      invalidate();
      if (result.bumpedKm) queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
    },
  });

  const deleteService = useMutation({
    mutationFn: (id: string) => changeService(id),
    onSuccess: invalidate,
  });

  /** Saves changes to a part, creating its doc if it was never registered. */
  const savePart = async (part: GaragePart, updates: Partial<NewComponent>) => {
    if (part.virtual) {
      await addComponent.mutateAsync({ data: { ...toComponentDoc(part), ...updates }, id: part.id });
      return;
    }
    // Persist the catalog link (and its canonical name) for matched legacy components.
    const link = part.catalog_id ? { catalog_id: part.catalog_id, name: part.name } : {};
    await updateComponent.mutateAsync({ id: part.id, updates: { ...link, ...updates } });
  };

  return {
    savePart,
    updateComponent: (id: string, updates: Partial<NewComponent>) =>
      updateComponent.mutateAsync({ id, updates }),
    deleteComponent: deleteComponent.mutateAsync,
    addService: (data: NewService, component?: CarComponent) =>
      addService.mutateAsync({ data, component }),
    updateService: (id: string, updates: Partial<NewService>) =>
      updateService.mutateAsync({ id, updates }),
    deleteService: deleteService.mutateAsync,
    isSaving:
      addComponent.isPending ||
      updateComponent.isPending ||
      deleteComponent.isPending ||
      addService.isPending ||
      updateService.isPending ||
      deleteService.isPending,
  };
}
