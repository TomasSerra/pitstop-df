"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from "@/lib/supabase/client";
import { Car } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';
import { handleSupabaseError } from '@/lib/supabase/query-helpers';

/**
 * Fetches all cars for the current user
 */
async function fetchUserCars() {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('User not authenticated');
  }

  const { data, error } = await supabase
    .from("cars")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return handleSupabaseError(data, error);
}

/**
 * Fetches the current car preference for the user
 */
async function fetchCurrentCarPreference() {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("user_preferences")
    .select("current_car_id")
    .eq("user_id", user.id)
    .maybeSingle();

  // Don't throw on error for preferences - just return null
  if (error) {
    console.error('[use-car] Error fetching preferences:', error);
    return null;
  }

  return data;
}

/**
 * Custom hook for managing user cars and current car selection
 *
 * Features:
 * - Automatic caching (data stays fresh for 2 minutes)
 * - No refetch when navigating between pages (unless stale)
 * - Optimistic updates for instant UI feedback
 * - Automatic error handling with rollback
 */
export function useCar() {
  const queryClient = useQueryClient();

  // Query 1: Fetch all user cars
  const {
    data: cars = [],
    isLoading: carsLoading,
    error: carsError,
  } = useQuery({
    queryKey: queryKeys.cars.list('current'), // 'current' represents current user
    queryFn: fetchUserCars,
    staleTime: 1000 * 60 * 2, // Cars list stays fresh for 2 minutes
  });

  // Query 2: Fetch current car preference
  const {
    data: preference,
    isLoading: preferenceLoading,
  } = useQuery({
    queryKey: queryKeys.user.preferences('current'),
    queryFn: fetchCurrentCarPreference,
    enabled: cars.length > 0, // Only run when we have cars
    staleTime: 1000 * 60 * 5, // Preferences stay fresh for 5 minutes
  });

  // Derive current car from cars and preference
  const currentCar = cars.find(
    (car: Car) => car.id === preference?.current_car_id
  ) || cars[0] || null;

  const isLoading = carsLoading || preferenceLoading;

  // Mutation for setting current car
  const setCurrentCarMutation = useMutation({
    mutationFn: async (carId: string) => {
      const supabase = createClient();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { error } = await supabase
        .from("user_preferences")
        .upsert({
          user_id: user.id,
          current_car_id: carId,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
      return carId;
    },
    onMutate: async (carId) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.user.preferences('current')
      });

      // Snapshot previous value
      const previousPreference = queryClient.getQueryData(
        queryKeys.user.preferences('current')
      );

      // Optimistically update to new value
      queryClient.setQueryData(
        queryKeys.user.preferences('current'),
        { current_car_id: carId }
      );

      return { previousPreference };
    },
    onError: (err, carId, context) => {
      // Rollback on error
      if (context?.previousPreference) {
        queryClient.setQueryData(
          queryKeys.user.preferences('current'),
          context.previousPreference
        );
      }
      console.error('[use-car] Error setting current car:', err);
    },
    onSuccess: () => {
      // Invalidate to ensure sync with server
      queryClient.invalidateQueries({
        queryKey: queryKeys.user.preferences('current')
      });
    },
  });

  const refreshCars = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.user.preferences('current') });
  };

  return {
    currentCar,
    cars,
    isLoading,
    error: carsError,
    setCurrentCar: (carId: string) => setCurrentCarMutation.mutate(carId),
    setCurrentCarAsync: (carId: string) => setCurrentCarMutation.mutateAsync(carId),
    isSettingCar: setCurrentCarMutation.isPending,
    refreshCars,
  };
}
