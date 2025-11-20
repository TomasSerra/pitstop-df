"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from "@/lib/supabase/client";
import { MaintenanceRecord, UpcomingMaintenance, MaintenanceStatus } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';
import { handleSupabaseError } from '@/lib/supabase/query-helpers';

/**
 * Fetches all maintenance records for a specific car
 */
async function fetchMaintenanceRecords(carId: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("maintenance_records")
    .select("*")
    .eq("car_id", carId)
    .order("next_service_date", { ascending: true });

  return handleSupabaseError(data, error);
}

/**
 * Calculates upcoming maintenance with status and remaining days/km
 */
function calculateUpcomingMaintenance(
  records: MaintenanceRecord[],
  currentKm: number
): UpcomingMaintenance[] {
  const today = new Date();

  return records
    .filter((record: MaintenanceRecord) => record.next_service_date || record.next_service_km)
    .map((record: MaintenanceRecord) => {
      const nextDate = record.next_service_date ? new Date(record.next_service_date) : null;
      const daysRemaining = nextDate
        ? Math.ceil((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        : null;
      const kmRemaining = record.next_service_km
        ? record.next_service_km - currentKm
        : null;

      let status: MaintenanceStatus = "ok";
      if ((kmRemaining !== null && kmRemaining <= 0) || (daysRemaining !== null && daysRemaining < 0)) {
        status = "overdue";
      } else if ((kmRemaining !== null && kmRemaining <= 500) || (daysRemaining !== null && daysRemaining <= 7)) {
        status = "due-soon";
      }

      return {
        ...record,
        status,
        km_remaining: kmRemaining,
        days_remaining: daysRemaining,
      };
    })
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
 * Custom hook for managing maintenance records with React Query
 *
 * Features:
 * - Automatic caching (data stays fresh for 2 minutes)
 * - No refetch when navigating between pages (unless stale)
 * - Automatic calculation of upcoming maintenance with status
 * - Mutations for add/update/delete operations
 */
export function useMaintenanceRecords(carId: string | undefined, currentKm?: number) {
  const queryClient = useQueryClient();

  // Query: Fetch all maintenance records for the car
  const {
    data: records = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.maintenance.list(carId || ''),
    queryFn: () => fetchMaintenanceRecords(carId!),
    enabled: !!carId, // Only run when carId exists
    staleTime: 1000 * 60 * 2, // Data stays fresh for 2 minutes
  });

  // Calculate upcoming maintenance (only if we have currentKm)
  const upcomingMaintenance = currentKm !== undefined
    ? calculateUpcomingMaintenance(records, currentKm).slice(0, 5) // Top 5
    : [];

  // Mutation for adding a new maintenance record
  const addRecordMutation = useMutation({
    mutationFn: async (newRecord: Omit<MaintenanceRecord, 'id' | 'created_at'>) => {
      const supabase = createClient();

      const { data, error } = await supabase
        .from('maintenance_records')
        .insert(newRecord)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Invalidate maintenance records cache to trigger refetch
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
    },
  });

  // Mutation for deleting a maintenance record
  const deleteRecordMutation = useMutation({
    mutationFn: async (recordId: string) => {
      const supabase = createClient();

      const { error } = await supabase
        .from('maintenance_records')
        .delete()
        .eq('id', recordId);

      if (error) throw error;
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
    onError: (err, recordId, context) => {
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

  const refreshRecords = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
  };

  return {
    // Data
    records,
    upcomingMaintenance,
    isLoading,
    error,

    // Mutations
    addRecord: (record: Omit<MaintenanceRecord, 'id' | 'created_at'>) =>
      addRecordMutation.mutate(record),
    addRecordAsync: (record: Omit<MaintenanceRecord, 'id' | 'created_at'>) =>
      addRecordMutation.mutateAsync(record),
    isAddingRecord: addRecordMutation.isPending,

    deleteRecord: (recordId: string) => deleteRecordMutation.mutate(recordId),
    isDeletingRecord: deleteRecordMutation.isPending,

    // Utilities
    refreshRecords,
  };
}
