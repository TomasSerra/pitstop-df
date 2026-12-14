"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { readVehicleFields } from "@/lib/firebase/read-vehicle-fields";
import { useAuth } from "@/lib/firebase/auth-context";
import { queryKeys } from "@/lib/query-keys";
import {
  compareDocuments,
  documentType,
  getDocumentStatus,
  isDocumentAvailable,
  type DocumentWithStatus,
} from "@/lib/documents";
import { vehicleTypeOf } from "@/lib/vehicle-types";
import type { Car, CarDocument, DocumentData, DocumentTypeId, UserSettings } from "@/lib/types";

const docsPath = (uid: string, carId: string) => ["users", uid, "cars", carId, "documents"] as const;

function normalizeDocument(id: string, data: Record<string, unknown>): CarDocument {
  const type = documentType(data.type as string).id;
  return {
    id,
    type,
    name: (data.name as string) || documentType(type).label,
    number: (data.number as string) ?? null,
    issue_date: (data.issue_date as string) ?? null,
    expiry_date: (data.expiry_date as string) ?? null,
    notes: (data.notes as string) ?? null,
  };
}

async function fetchDocuments(uid: string, carId: string): Promise<CarDocument[]> {
  const snap = await getDocs(collection(db, ...docsPath(uid, carId)));
  return snap.docs.map((d) => normalizeDocument(d.id, d.data()));
}

export function useDocumentsSummary(car: Car | null, settings: UserSettings) {
  const { user } = useAuth();
  const carId = car?.id ?? "";
  const vehicleType = vehicleTypeOf(car);
  const { data } = useQuery({
    queryKey: queryKeys.documents.summary(carId, user?.uid ?? ""),
    queryFn: async ({ signal }) => {
      const rows = await readVehicleFields(user!, carId, "documents", ["type", "expiry_date"], signal);
      return rows.map(({ fields }) => {
        const { id: type, label: name } = documentType(fields.type as string);
        return { type, name, expiry_date: (fields.expiry_date as string) ?? null };
      });
    },
    enabled: !!user && !!car,
  });
  return useMemo(
    () => data?.filter((doc) => isDocumentAvailable(doc, vehicleType))
      .map((doc) => ({ ...doc, statusInfo: getDocumentStatus(doc, settings) }))
      .sort(compareDocuments),
    [data, settings, vehicleType]
  );
}

/**
 * Paperwork of a vehicle (VTV, registro, seguro…) with its expiry status, most
 * urgent first. Documents that don't apply to the vehicle's type are left out.
 */
export function useDocuments(car: Car | null, settings?: UserSettings, active = true) {
  const { user } = useAuth();
  const carId = car?.id ?? "";
  const enabled = active && !!user && !!car;

  const query = useQuery({
    queryKey: queryKeys.documents.list(carId),
    queryFn: () => fetchDocuments(user!.uid, carId),
    enabled,
  });

  const vehicleType = vehicleTypeOf(car);
  const documents: DocumentWithStatus[] = useMemo(
    () =>
      (query.data ?? [])
        .filter((d) => isDocumentAvailable(d, vehicleType))
        .map((d) => ({ ...d, statusInfo: getDocumentStatus(d, settings) }))
        .sort(compareDocuments),
    [query.data, settings, vehicleType]
  );

  return {
    documents,
    /** Expired or about to expire. */
    alerts: documents.filter((d) => d.statusInfo.status === "overdue" || d.statusInfo.status === "critical"),
    isLoading: enabled && query.isLoading,
    error: query.error,
  };
}

export function useDocumentMutations(car: Car | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const carId = car?.id ?? "";

  const requireUid = () => {
    if (!user || !car) throw new Error("No hay un vehículo seleccionado");
    return user.uid;
  };
  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.documents.list(carId) });

  const save = useMutation({
    mutationFn: async ({ id, type, data }: { id?: string; type: DocumentTypeId; data: DocumentData }) => {
      const ref = doc(db, ...docsPath(requireUid(), carId), id ?? type);
      const fields = { ...data, updated_at: serverTimestamp() };
      if (id) {
        await updateDoc(ref, fields);
      } else {
        await setDoc(ref, { ...fields, type, name: documentType(type).label, created_at: serverTimestamp() }, { merge: true });
      }
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await deleteDoc(doc(db, ...docsPath(requireUid(), carId), id));
    },
    onSuccess: invalidate,
  });

  return {
    saveDocument: save.mutateAsync,
    deleteDocument: remove.mutateAsync,
    isSaving: save.isPending || remove.isPending,
  };
}
