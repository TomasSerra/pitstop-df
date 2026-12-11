"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  collection,
  query,
  orderBy,
  getDocs,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { Car } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';
import { vehicleTypeOf, type VehicleTypeId } from "@/lib/vehicle-types";

/**
 * Fetches all cars for a user from subcollection users/{userId}/cars
 */
async function fetchUserCars(userId: string): Promise<Car[]> {
  const q = query(
    collection(db, "users", userId, "cars"),
    orderBy("created_at", "desc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(d => ({
    id: d.id,
    ...d.data()
  })) as Car[];
}

/**
 * Fetches the current car preference for a user by userId
 */
async function fetchCurrentCarPreference(userId: string) {
  const userDocRef = doc(db, "users", userId);
  const userDoc = await getDoc(userDocRef);

  if (!userDoc.exists()) {
    return null;
  }

  const data = userDoc.data();
  return { current_car_id: data.current_car_id || null };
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
  const { user } = useAuth();

  // Query 1: Fetch all user cars - only when user is authenticated
  const {
    data: cars = [],
    isLoading: carsLoading,
    error: carsError,
  } = useQuery({
    queryKey: queryKeys.cars.list(user?.uid || ''),
    queryFn: () => fetchUserCars(user!.uid),
    staleTime: 1000 * 60 * 2,
    enabled: !!user, // Only run when user is authenticated
  });

  // Query 2: Fetch current car preference
  const {
    data: preference,
    isLoading: preferenceLoading,
  } = useQuery({
    queryKey: queryKeys.user.preferences(user?.uid || ''),
    queryFn: () => fetchCurrentCarPreference(user!.uid),
    enabled: !!user && cars.length > 0,
    staleTime: 1000 * 60 * 5,
  });

  // Derive current car from cars and preference
  const currentCar = cars.find(
    (car: Car) => car.id === preference?.current_car_id
  ) || cars[0] || null;

  const isLoading = carsLoading || preferenceLoading;

  // Mutation for setting current car
  const setCurrentCarMutation = useMutation({
    mutationFn: async (carId: string) => {
      if (!user) throw new Error('User not authenticated');

      const userDocRef = doc(db, "users", user.uid);
      await setDoc(userDocRef, {
        current_car_id: carId,
        updated_at: serverTimestamp(),
      }, { merge: true });

      return carId;
    },
    onMutate: async (carId) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.user.preferences(user?.uid || '')
      });

      // Snapshot previous value
      const previousPreference = queryClient.getQueryData(
        queryKeys.user.preferences(user?.uid || '')
      );

      // Optimistically update to new value
      queryClient.setQueryData(
        queryKeys.user.preferences(user?.uid || ''),
        { current_car_id: carId }
      );

      return { previousPreference };
    },
    onError: (err, _carId, context) => {
      // Rollback on error
      if (context?.previousPreference) {
        queryClient.setQueryData(
          queryKeys.user.preferences(user?.uid || ''),
          context.previousPreference
        );
      }
      console.error('[use-car] Error setting current car:', err);
    },
    onSuccess: () => {
      // Invalidate to ensure sync with server
      queryClient.invalidateQueries({
        queryKey: queryKeys.user.preferences(user?.uid || '')
      });
    },
  });

  const refreshCars = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.cars.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.user.preferences(user?.uid || '') });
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

/** Type of the current vehicle ("car" while it loads or when there is none). */
export function useVehicleType(): VehicleTypeId {
  const { currentCar } = useCar();
  return vehicleTypeOf(currentCar);
}
