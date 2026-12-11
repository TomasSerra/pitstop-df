"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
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
import type { Car, CarDocument, NewDocument, UserSettings } from "@/lib/types";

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

/**
 * Paperwork of a vehicle (VTV, registro, seguro…) with its expiry status, most
 * urgent first. Documents that don't apply to the vehicle's type are left out.
 */
export function useDocuments(car: Car | null, settings?: UserSettings) {
  const { user } = useAuth();
  const carId = car?.id ?? "";
  const enabled = !!user && !!car;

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
    if (!user || !car) throw new Error("No hay un auto seleccionado");
    return user.uid;
  };
  const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.documents.list(carId) });

  const add = useMutation({
    mutationFn: async (data: NewDocument) => {
      const ref = await addDoc(collection(db, ...docsPath(requireUid(), carId)), {
        ...data,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      return ref.id;
    },
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<NewDocument> }) => {
      await updateDoc(doc(db, ...docsPath(requireUid(), carId), id), {
        ...updates,
        updated_at: serverTimestamp(),
      });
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
    addDocument: add.mutateAsync,
    updateDocument: (id: string, updates: Partial<NewDocument>) => update.mutateAsync({ id, updates }),
    deleteDocument: remove.mutateAsync,
    isSaving: add.isPending || update.isPending || remove.isPending,
  };
}
