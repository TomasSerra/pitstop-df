"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { UserSettings, DEFAULT_USER_SETTINGS } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';

/**
 * Fetches user settings from Firestore
 */
async function fetchUserSettings(userId: string): Promise<UserSettings> {
  const userDocRef = doc(db, "users", userId);
  const userDoc = await getDoc(userDocRef);

  if (!userDoc.exists()) {
    return DEFAULT_USER_SETTINGS;
  }

  const data = userDoc.data();
  return {
    critical_km: data.critical_km ?? DEFAULT_USER_SETTINGS.critical_km,
    critical_days: data.critical_days ?? DEFAULT_USER_SETTINGS.critical_days,
  };
}

/**
 * Custom hook for managing user settings (critical thresholds)
 *
 * Features:
 * - Automatic caching (data stays fresh for 5 minutes)
 * - Default values if not set
 * - Optimistic updates for instant UI feedback
 */
export function useUserSettings() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Query: Fetch user settings
  const {
    data: settings = DEFAULT_USER_SETTINGS,
    isLoading,
    error,
  } = useQuery({
    queryKey: queryKeys.user.settings(user?.uid || ''),
    queryFn: () => fetchUserSettings(user!.uid),
    enabled: !!user,
    staleTime: 1000 * 60 * 5, // Data stays fresh for 5 minutes
  });

  // Mutation for updating settings
  const updateSettingsMutation = useMutation({
    mutationFn: async (newSettings: Partial<UserSettings>) => {
      if (!user) throw new Error('User not authenticated');

      const userDocRef = doc(db, "users", user.uid);
      await setDoc(userDocRef, {
        ...newSettings,
        updated_at: serverTimestamp(),
      }, { merge: true });

      return newSettings;
    },
    onMutate: async (newSettings) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.user.settings(user?.uid || '')
      });

      // Snapshot previous value
      const previousSettings = queryClient.getQueryData<UserSettings>(
        queryKeys.user.settings(user?.uid || '')
      );

      // Optimistically update to new value
      queryClient.setQueryData<UserSettings>(
        queryKeys.user.settings(user?.uid || ''),
        (old) => ({ ...DEFAULT_USER_SETTINGS, ...old, ...newSettings })
      );

      return { previousSettings };
    },
    onError: (err, _newSettings, context) => {
      // Rollback on error
      if (context?.previousSettings) {
        queryClient.setQueryData(
          queryKeys.user.settings(user?.uid || ''),
          context.previousSettings
        );
      }
      console.error('[use-user-settings] Error updating settings:', err);
    },
    onSettled: () => {
      // Invalidate to ensure sync with server
      queryClient.invalidateQueries({
        queryKey: queryKeys.user.settings(user?.uid || '')
      });
    },
  });

  return {
    settings,
    isLoading,
    error,
    updateSettings: (newSettings: Partial<UserSettings>) =>
      updateSettingsMutation.mutate(newSettings),
    updateSettingsAsync: (newSettings: Partial<UserSettings>) =>
      updateSettingsMutation.mutateAsync(newSettings),
    isUpdating: updateSettingsMutation.isPending,
  };
}
