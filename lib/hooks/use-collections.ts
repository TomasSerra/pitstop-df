"use client";

import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/react-query';
import { createClient } from "@/lib/supabase/client";
import { Collection, MaintenanceItem } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';
import { handleSupabaseError } from '@/lib/supabase/query-helpers';

/**
 * Fetches all collections for a specific car
 */
async function fetchCollections(carId: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .eq("car_id", carId)
    .order("created_at", { ascending: true });

  return handleSupabaseError(data, error);
}

/**
 * Fetches all maintenance items for a specific collection
 */
async function fetchMaintenanceItems(collectionId: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("maintenance_items")
    .select("*")
    .eq("collection_id", collectionId)
    .order("created_at", { ascending: true });

  return handleSupabaseError(data, error);
}

/**
 * Custom hook for managing collections and their maintenance items with React Query
 *
 * Features:
 * - Automatic caching (data stays fresh for 2 minutes)
 * - No refetch when navigating between pages (unless stale)
 * - Parallel fetching of items for each collection
 * - Mutations for add/update/delete operations on both collections and items
 */
export function useCollections(carId: string | undefined) {
  const queryClient = useQueryClient();

  // Query: Fetch all collections for the car
  const {
    data: collections = [],
    isLoading: collectionsLoading,
    error: collectionsError,
  } = useQuery({
    queryKey: queryKeys.collections.list(carId || ''),
    queryFn: () => fetchCollections(carId!),
    enabled: !!carId, // Only run when carId exists
    staleTime: 1000 * 60 * 2, // Data stays fresh for 2 minutes
  });

  // Queries: Fetch items for each collection (parallel fetching)
  const itemsQueries = useQueries({
    queries: collections.map((collection: Collection) => ({
      queryKey: queryKeys.maintenanceItems.list(collection.id),
      queryFn: () => fetchMaintenanceItems(collection.id),
      staleTime: 1000 * 60 * 2, // Data stays fresh for 2 minutes
      enabled: !!carId, // Only run when carId exists
    })),
  });

  // Combine collections with their items
  const collectionsWithItems = collections.map((collection: Collection, index: number) => ({
    ...collection,
    items: (itemsQueries[index]?.data as MaintenanceItem[]) || [],
  }));

  const isLoading = collectionsLoading || itemsQueries.some(query => query.isLoading);

  // Mutation: Add new collection
  const addCollectionMutation = useMutation({
    mutationFn: async (newCollection: { car_id: string; name: string }) => {
      const supabase = createClient();

      const { data, error } = await supabase
        .from('collections')
        .insert(newCollection)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    },
  });

  // Mutation: Delete collection
  const deleteCollectionMutation = useMutation({
    mutationFn: async (collectionId: string) => {
      const supabase = createClient();

      const { error } = await supabase
        .from('collections')
        .delete()
        .eq('id', collectionId);

      if (error) throw error;
      return collectionId;
    },
    onSuccess: (collectionId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceItems.list(collectionId) });
    },
  });

  // Mutation: Add new item to collection
  const addItemMutation = useMutation({
    mutationFn: async (newItem: Omit<MaintenanceItem, 'id' | 'created_at'>) => {
      const supabase = createClient();

      const { data, error } = await supabase
        .from('maintenance_items')
        .insert(newItem)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.maintenanceItems.list(data.collection_id)
      });
    },
  });

  // Mutation: Update item
  const updateItemMutation = useMutation({
    mutationFn: async ({ itemId, updates }: { itemId: string; updates: Partial<MaintenanceItem> }) => {
      const supabase = createClient();

      const { data, error } = await supabase
        .from('maintenance_items')
        .update(updates)
        .eq('id', itemId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.maintenanceItems.list(data.collection_id)
      });
    },
  });

  // Mutation: Delete item
  const deleteItemMutation = useMutation({
    mutationFn: async ({ itemId, collectionId }: { itemId: string; collectionId: string }) => {
      const supabase = createClient();

      const { error } = await supabase
        .from('maintenance_items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;
      return { itemId, collectionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.maintenanceItems.list(data.collectionId)
      });
    },
  });

  const refreshCollections = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceItems.all });
  };

  return {
    // Data
    collections: collectionsWithItems,
    isLoading,
    error: collectionsError,

    // Collection mutations
    addCollection: (collection: { car_id: string; name: string }) =>
      addCollectionMutation.mutate(collection),
    addCollectionAsync: (collection: { car_id: string; name: string }) =>
      addCollectionMutation.mutateAsync(collection),
    isAddingCollection: addCollectionMutation.isPending,

    deleteCollection: (collectionId: string) =>
      deleteCollectionMutation.mutate(collectionId),
    isDeletingCollection: deleteCollectionMutation.isPending,

    // Item mutations
    addItem: (item: Omit<MaintenanceItem, 'id' | 'created_at'>) =>
      addItemMutation.mutate(item),
    addItemAsync: (item: Omit<MaintenanceItem, 'id' | 'created_at'>) =>
      addItemMutation.mutateAsync(item),
    isAddingItem: addItemMutation.isPending,

    updateItem: (itemId: string, updates: Partial<MaintenanceItem>) =>
      updateItemMutation.mutate({ itemId, updates }),
    updateItemAsync: (itemId: string, updates: Partial<MaintenanceItem>) =>
      updateItemMutation.mutateAsync({ itemId, updates }),
    isUpdatingItem: updateItemMutation.isPending,

    deleteItem: (itemId: string, collectionId: string) =>
      deleteItemMutation.mutate({ itemId, collectionId }),
    isDeletingItem: deleteItemMutation.isPending,

    // Utilities
    refreshCollections,
  };
}
