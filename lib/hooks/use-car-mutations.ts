"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentReference,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { CURRENT_SCHEMA_VERSION } from "@/lib/migration/run-migration";
import { queryKeys } from "@/lib/query-keys";
import type { CarBodyType } from "@/lib/car-body-types";
import type { ChassisColor } from "@/lib/chassis-colors";
import type { Car } from "@/lib/types";
import type { VehicleDetails } from "@/lib/vehicle-details";
import type { VehicleTypeId } from "@/lib/vehicle-types";

/** Basics asked when adding a vehicle, plus the optional data loaded later. */
export interface CarInput extends Partial<VehicleDetails> {
  vehicle_type: VehicleTypeId;
  brand: string;
  model: string;
  year: number;
  current_km: number;
  chassis_color: ChassisColor;
  body_type: CarBodyType;
}

const BATCH_LIMIT = 400;

async function deleteRefs(refs: DocumentReference[]) {
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_LIMIT).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/** Collects every document under a car (new + legacy + wishlist) so the car can be removed cleanly. */
async function collectCarDocs(uid: string, carId: string): Promise<DocumentReference[]> {
  const base = ["users", uid, "cars", carId] as const;
  const refs: DocumentReference[] = [];

  for (const sub of ["components", "services", "documents", "maintenances"]) {
    const snap = await getDocs(collection(db, ...base, sub));
    snap.docs.forEach((d) => refs.push(d.ref));
  }

  const nested: Array<[string, string]> = [
    ["collections", "items"],
    ["wishlist_sections", "products"],
  ];
  for (const [parent, child] of nested) {
    const parents = await getDocs(collection(db, ...base, parent));
    for (const p of parents.docs) {
      const children = await getDocs(collection(p.ref, child));
      children.docs.forEach((d) => refs.push(d.ref));
      refs.push(p.ref);
    }
  }

  refs.push(doc(db, ...base));
  return refs;
}

export function useCarMutations() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.user.all });
  };

  const requireUser = () => {
    if (!user) throw new Error("Tenés que iniciar sesión");
    return user;
  };

  const addCar = useMutation({
    mutationFn: async (input: CarInput) => {
      const u = requireUser();
      // New cars start directly on the new structure, nothing to migrate.
      const ref = await addDoc(collection(db, "users", u.uid, "cars"), {
        ...input,
        schema_version: CURRENT_SCHEMA_VERSION,
        migration_reviewed: true,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      await setDoc(
        doc(db, "users", u.uid),
        { current_car_id: ref.id, updated_at: serverTimestamp() },
        { merge: true },
      );
      return ref.id;
    },
    onSuccess: invalidate,
  });

  const updateCar = useMutation({
    mutationFn: async ({ carId, updates }: { carId: string; updates: Partial<CarInput> & { migration_reviewed?: boolean } }) => {
      const u = requireUser();
      await updateDoc(doc(db, "users", u.uid, "cars", carId), {
        ...updates,
        updated_at: serverTimestamp(),
      });
      return u.uid;
    },
    onSuccess: (uid, { carId, updates }) => {
      queryClient.setQueryData<Car[]>(queryKeys.cars.list(uid), (cars) =>
        cars?.map((car) => car.id === carId ? { ...car, ...updates } : car),
      );
      invalidate();
    },
  });

  const deleteCar = useMutation({
    mutationFn: async (carId: string) => {
      const u = requireUser();
      const refs = await collectCarDocs(u.uid, carId);
      await deleteRefs(refs);
    },
    onSuccess: (_data, carId) => {
      queryClient.removeQueries({ queryKey: queryKeys.components.list(carId) });
      queryClient.removeQueries({ queryKey: queryKeys.services.list(carId) });
      queryClient.removeQueries({ queryKey: queryKeys.documents.list(carId) });
      invalidate();
    },
  });

  return {
    addCar: addCar.mutateAsync,
    updateCar: updateCar.mutateAsync,
    deleteCar: deleteCar.mutateAsync,
    isSaving: addCar.isPending || updateCar.isPending,
    isDeleting: deleteCar.isPending,
  };
}
