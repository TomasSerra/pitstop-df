"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  query,
  orderBy,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { parseISO } from 'date-fns';
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { MaintenanceRecord, UpcomingMaintenance, MaintenanceStatus, UserSettings, DEFAULT_USER_SETTINGS } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';

/**
 * Fetches all maintenance records for a specific car from subcollection
 */
async function fetchMaintenanceRecords(userId: string, carId: string): Promise<MaintenanceRecord[]> {
  const q = query(
    collection(db, "users", userId, "cars", carId, "maintenances"),
    orderBy("next_service_date", "asc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as MaintenanceRecord[];
}

/**
 * Calculates upcoming maintenance with status and remaining days/km
 * Only returns maintenances that are overdue or within critical thresholds
 */
function calculateUpcomingMaintenance(
  records: MaintenanceRecord[],
  currentKm: number,
  settings: UserSettings = DEFAULT_USER_SETTINGS
): UpcomingMaintenance[] {
  const today = new Date();
  const { critical_km, critical_days } = settings;

  return records
    .filter((record: MaintenanceRecord) => record.next_service_date || record.next_service_km)
    .map((record: MaintenanceRecord) => {
      const nextDate = record.next_service_date ? parseISO(record.next_service_date) : null;
      const daysRemaining = nextDate
        ? Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        : null;
      const kmRemaining = record.next_service_km
        ? record.next_service_km - currentKm
        : null;

      // Calculate status based on thresholds
      let status: MaintenanceStatus = "ok";
      if ((kmRemaining !== null && kmRemaining <= 0) || (daysRemaining !== null && daysRemaining < 0)) {
        status = "overdue";
      } else if (
        (kmRemaining !== null && kmRemaining <= critical_km) ||
        (daysRemaining !== null && daysRemaining <= critical_days)
      ) {
        status = "critical";
      }

      return {
        ...record,
        status,
        km_remaining: kmRemaining,
        days_remaining: daysRemaining,
      };
    })
    // Filter: only show overdue or critical (within threshold)
    .filter((m: UpcomingMaintenance) => m.status === "overdue" || m.status === "critical")
    .sort((a: UpcomingMaintenance, b: UpcomingMaintenance) => {
      // Sort overdue first
      if (a.status === "overdue" && b.status !== "overdue") return -1;
      if (a.status !== "overdue" && b.status === "overdue") return 1;

      // Then by km or days remaining
      if (a.km_remaining !== null && b.km_remaining !== null) {
        return a.km_remaining - b.km_remaining;
      }
      if (a.days_remaining !== null && b.days_remaining !== null) {
        return a.days_remaining - b.days_remaining;
      }
      return 0;
    });
}

/**
 * Filters records to return only "active" records.
 * Active = records whose ID is NOT referenced as parent_id by another record.
 * Used for main dashboard display (hides old records that have been replaced).
 */
function getActiveRecords(records: MaintenanceRecord[]): MaintenanceRecord[] {
  // Get all IDs that are referenced as parent_id (these are "old" replaced records)
  const parentIds = new Set(
    records
      .filter(r => r.parent_id)
      .map(r => r.parent_id)
  );

  // Return records that are NOT referenced as a parent
  return records.filter(r => !parentIds.has(r.id));
}

/**
 * Custom hook for managing maintenance records with React Query
 *
 * Features:
 * - Automatic caching (data stays fresh for 2 minutes)
 * - No refetch when navigating between pages (unless stale)
 * - Automatic calculation of upcoming maintenance with status
 * - Mutations for add/update/delete operations
 * - activeRecords: filtered to show only the latest in each chain
 */
export function useMaintenanceRecords(
  carId: string | undefined,
  currentKm?: number,
  settings?: UserSettings
) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Query: Fetch all maintenance records for the car
  const {
    data: records = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.maintenance.list(carId || ''),
    queryFn: () => fetchMaintenanceRecords(user!.uid, carId!),
    enabled: !!carId && !!user, // Only run when carId and user exist
    staleTime: 1000 * 60 * 2, // Data stays fresh for 2 minutes
  });

  // Filter to get only active records (not replaced by newer ones)
  const activeRecords = getActiveRecords(records);

  // Calculate upcoming maintenance from ACTIVE records only (only if we have currentKm)
  // Uses provided settings or defaults
  const upcomingMaintenance = currentKm !== undefined
    ? calculateUpcomingMaintenance(activeRecords, currentKm, settings || DEFAULT_USER_SETTINGS)
    : [];

  // Mutation for adding a new maintenance record
  const addRecordMutation = useMutation({
    mutationFn: async (newRecord: Omit<MaintenanceRecord, 'id' | 'created_at' | 'updated_at'>) => {
      if (!user || !carId) throw new Error('User or car not found');

      const docRef = await addDoc(
        collection(db, 'users', user.uid, 'cars', carId, 'maintenances'),
        {
          ...newRecord,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        }
      );

      return { id: docRef.id, ...newRecord };
    },
    onSuccess: () => {
      // Invalidate maintenance records cache to trigger refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
    },
  });

  // Mutation for deleting a maintenance record
  const deleteRecordMutation = useMutation({
    mutationFn: async (recordId: string) => {
      if (!user || !carId) throw new Error('User or car not found');
      await deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'maintenances', recordId));
      return recordId;
    },
    onMutate: async (recordId) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.maintenance.list(carId || '')
      });

      // Snapshot previous value
      const previousRecords = queryClient.getQueryData<MaintenanceRecord[]>(
        queryKeys.maintenance.list(carId || '')
      );

      // Optimistically update by removing the record
      if (previousRecords) {
        queryClient.setQueryData<MaintenanceRecord[]>(
          queryKeys.maintenance.list(carId || ''),
          previousRecords.filter(record => record.id !== recordId)
        );
      }

      return { previousRecords };
    },
    onError: (err, _recordId, context) => {
      // Rollback on error
      if (context?.previousRecords) {
        queryClient.setQueryData(
          queryKeys.maintenance.list(carId || ''),
          context.previousRecords
        );
      }
      console.error('[use-maintenance-records] Error deleting record:', err);
    },
    onSettled: () => {
      // Always refetch after error or success to ensure sync
      queryClient.invalidateQueries({
        queryKey: queryKeys.maintenance.list(carId || '')
      });
    },
  });

  // Mutation for updating a maintenance record
  const updateRecordMutation = useMutation({
    mutationFn: async ({ recordId, updates }: { recordId: string; updates: Partial<MaintenanceRecord> }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const recordRef = doc(db, 'users', user.uid, 'cars', carId, 'maintenances', recordId);
      await updateDoc(recordRef, {
        ...updates,
        updated_at: serverTimestamp(),
      });

      return { id: recordId, ...updates };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
    },
  });

  const refreshRecords = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
  };

  return {
    // Data
    records,           // All records (for calendar view)
    activeRecords,     // Only active records - not replaced by newer ones (for dashboard)
    upcomingMaintenance,
    isLoading,
    error,

    // Mutations
    addRecord: (record: Omit<MaintenanceRecord, 'id' | 'created_at' | 'updated_at'>) =>
      addRecordMutation.mutate(record),
    addRecordAsync: (record: Omit<MaintenanceRecord, 'id' | 'created_at' | 'updated_at'>) =>
      addRecordMutation.mutateAsync(record),
    isAddingRecord: addRecordMutation.isPending,

    updateRecord: (recordId: string, updates: Partial<MaintenanceRecord>) =>
      updateRecordMutation.mutate({ recordId, updates }),
    updateRecordAsync: (recordId: string, updates: Partial<MaintenanceRecord>) =>
      updateRecordMutation.mutateAsync({ recordId, updates }),
    isUpdatingRecord: updateRecordMutation.isPending,

    deleteRecord: (recordId: string) => deleteRecordMutation.mutate(recordId),
    isDeletingRecord: deleteRecordMutation.isPending,

    // Utilities
    refreshRecords,
  };
}
