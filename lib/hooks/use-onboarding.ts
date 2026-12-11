"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { queryKeys } from "@/lib/query-keys";

/**
 * First-time onboarding ("add your first vehicle"). Done once it was completed
 * or skipped: `users/{uid}.onboarding_completed`.
 */
export function useOnboarding() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = queryKeys.user.onboarding(user?.uid ?? "");

  const { data: completed, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const snap = await getDoc(doc(db, "users", user!.uid));
      return snap.exists() && snap.data().onboarding_completed === true;
    },
    enabled: !!user,
    staleTime: Infinity,
  });

  const complete = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Tenés que iniciar sesión");
      await setDoc(
        doc(db, "users", user.uid),
        { onboarding_completed: true, updated_at: serverTimestamp() },
        { merge: true },
      );
    },
    // Optimistic: the onboarding closes at once even if the write fails (it is
    // retried on the next visit, since the flag stays unset on the server).
    onMutate: () => queryClient.setQueryData(key, true),
    onError: (err) => console.error("[use-onboarding] Error saving onboarding:", err),
  });

  return {
    /** null while unknown (signed out or loading). */
    completed: isLoading || completed === undefined ? null : completed,
    completeOnboarding: () => complete.mutate(),
  };
}
