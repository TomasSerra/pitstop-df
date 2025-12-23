"use client";

import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/react-query';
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
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/lib/firebase/auth-context";
import { Collection, MaintenanceItem, SectionProperty } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';

/**
 * Fetches all collections for a specific car from subcollection
 */
async function fetchCollections(userId: string, carId: string): Promise<Collection[]> {
  const q = query(
    collection(db, "users", userId, "cars", carId, "collections"),
    orderBy("created_at", "asc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as Collection[];
}

/**
 * Fetches all maintenance items for a specific collection from subcollection
 */
async function fetchMaintenanceItems(
  userId: string,
  carId: string,
  collectionId: string
): Promise<MaintenanceItem[]> {
  const q = query(
    collection(db, "users", userId, "cars", carId, "collections", collectionId, "items"),
    orderBy("created_at", "asc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as MaintenanceItem[];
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
  const { user } = useAuth();

  // Query: Fetch all collections for the car
  const {
    data: collections = [],
    isLoading: collectionsLoading,
    error: collectionsError,
  } = useQuery({
    queryKey: queryKeys.collections.list(carId || ''),
    queryFn: () => fetchCollections(user!.uid, carId!),
    enabled: !!carId && !!user, // Only run when carId and user exist
    staleTime: 1000 * 60 * 2, // Data stays fresh for 2 minutes
  });

  // Queries: Fetch items for each collection (parallel fetching)
  const itemsQueries = useQueries({
    queries: collections.map((coll: Collection) => ({
      queryKey: queryKeys.maintenanceItems.list(coll.id),
      queryFn: () => fetchMaintenanceItems(user!.uid, carId!, coll.id),
      staleTime: 1000 * 60 * 2, // Data stays fresh for 2 minutes
      enabled: !!carId && !!user, // Only run when carId and user exist
    })),
  });

  // Combine collections with their items
  const collectionsWithItems = collections.map((coll: Collection, index: number) => ({
    ...coll,
    items: (itemsQueries[index]?.data as MaintenanceItem[]) || [],
  }));

  const isLoading = collectionsLoading || itemsQueries.some(q => q.isLoading);

  // Mutation: Add new collection
  const addCollectionMutation = useMutation({
    mutationFn: async (newCollection: { name: string }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const docRef = await addDoc(
        collection(db, 'users', user.uid, 'cars', carId, 'collections'),
        {
          name: newCollection.name,
          created_at: serverTimestamp(),
        }
      );

      return { id: docRef.id, name: newCollection.name };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    },
  });

  // Mutation: Delete collection (with cascade delete of items)
  const deleteCollectionMutation = useMutation({
    mutationFn: async (collectionId: string) => {
      if (!user || !carId) throw new Error('User or car not found');

      // First, delete all items in the collection
      const itemsRef = collection(
        db,
        'users', user.uid, 'cars', carId, 'collections', collectionId, 'items'
      );
      const itemsSnapshot = await getDocs(itemsRef);

      const deletePromises = itemsSnapshot.docs.map(itemDoc =>
        deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'collections', collectionId, 'items', itemDoc.id))
      );
      await Promise.all(deletePromises);

      // Then delete the collection
      await deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'collections', collectionId));

      return collectionId;
    },
    onSuccess: (collectionId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.maintenanceItems.list(collectionId) });
    },
  });

  // Mutation: Update collection
  const updateCollectionMutation = useMutation({
    mutationFn: async ({ collectionId, updates }: { collectionId: string; updates: { name: string } }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const collRef = doc(db, 'users', user.uid, 'cars', carId, 'collections', collectionId);
      await updateDoc(collRef, updates);

      return { id: collectionId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.collections.all });
    },
  });

  // Mutation: Add new item to collection
  const addItemMutation = useMutation({
    mutationFn: async (newItem: { collectionId: string; title: string; properties: SectionProperty[] }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const docRef = await addDoc(
        collection(db, 'users', user.uid, 'cars', carId, 'collections', newItem.collectionId, 'items'),
        {
          title: newItem.title,
          properties: newItem.properties,
          created_at: serverTimestamp(),
        }
      );

      return { id: docRef.id, collectionId: newItem.collectionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.maintenanceItems.list(data.collectionId)
      });
    },
  });

  // Mutation: Update item
  const updateItemMutation = useMutation({
    mutationFn: async ({ itemId, collectionId, updates }: { itemId: string; collectionId: string; updates: Partial<MaintenanceItem> }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const itemRef = doc(db, 'users', user.uid, 'cars', carId, 'collections', collectionId, 'items', itemId);
      await updateDoc(itemRef, updates);

      return { id: itemId, collectionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.maintenanceItems.list(data.collectionId)
      });
    },
  });

  // Mutation: Delete item
  const deleteItemMutation = useMutation({
    mutationFn: async ({ itemId, collectionId }: { itemId: string; collectionId: string }) => {
      if (!user || !carId) throw new Error('User or car not found');
      await deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'collections', collectionId, 'items', itemId));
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
    addCollection: (name: string) =>
      addCollectionMutation.mutate({ name }),
    addCollectionAsync: (name: string) =>
      addCollectionMutation.mutateAsync({ name }),
    isAddingCollection: addCollectionMutation.isPending,

    deleteCollection: (collectionId: string) =>
      deleteCollectionMutation.mutate(collectionId),
    isDeletingCollection: deleteCollectionMutation.isPending,

    updateCollection: (collectionId: string, updates: { name: string }) =>
      updateCollectionMutation.mutate({ collectionId, updates }),
    isUpdatingCollection: updateCollectionMutation.isPending,

    // Item mutations
    addItem: (collectionId: string, item: { title: string; properties: SectionProperty[] }) =>
      addItemMutation.mutate({ collectionId, ...item }),
    addItemAsync: (collectionId: string, item: { title: string; properties: SectionProperty[] }) =>
      addItemMutation.mutateAsync({ collectionId, ...item }),
    isAddingItem: addItemMutation.isPending,

    updateItem: (itemId: string, collectionId: string, updates: Partial<MaintenanceItem>) =>
      updateItemMutation.mutate({ itemId, collectionId, updates }),
    updateItemAsync: (itemId: string, collectionId: string, updates: Partial<MaintenanceItem>) =>
      updateItemMutation.mutateAsync({ itemId, collectionId, updates }),
    isUpdatingItem: updateItemMutation.isPending,

    deleteItem: (itemId: string, collectionId: string) =>
      deleteItemMutation.mutate({ itemId, collectionId }),
    isDeletingItem: deleteItemMutation.isPending,

    // Utilities
    refreshCollections,
  };
}
