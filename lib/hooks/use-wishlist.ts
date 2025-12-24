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
import { WishlistSection, WishlistProduct } from "@/lib/types";
import { queryKeys } from '@/lib/query-keys';

/**
 * Fetches all wishlist sections for a specific car from subcollection
 */
async function fetchWishlistSections(userId: string, carId: string): Promise<WishlistSection[]> {
  const q = query(
    collection(db, "users", userId, "cars", carId, "wishlist_sections"),
    orderBy("created_at", "asc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as WishlistSection[];
}

/**
 * Fetches all products for a specific wishlist section from subcollection
 */
async function fetchWishlistProducts(
  userId: string,
  carId: string,
  sectionId: string
): Promise<WishlistProduct[]> {
  const q = query(
    collection(db, "users", userId, "cars", carId, "wishlist_sections", sectionId, "products"),
    orderBy("created_at", "asc")
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as WishlistProduct[];
}

/**
 * Custom hook for managing wishlist sections and their products with React Query
 *
 * Features:
 * - Automatic caching (data stays fresh for 2 minutes)
 * - No refetch when navigating between pages (unless stale)
 * - Parallel fetching of products for each section
 * - Mutations for add/update/delete operations on both sections and products
 */
export function useWishlist(carId: string | undefined) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Query: Fetch all wishlist sections for the car
  const {
    data: sections = [],
    isLoading: sectionsLoading,
    error: sectionsError,
  } = useQuery({
    queryKey: queryKeys.wishlistSections.list(carId || ''),
    queryFn: () => fetchWishlistSections(user!.uid, carId!),
    enabled: !!carId && !!user,
    staleTime: 1000 * 60 * 2,
  });

  // Queries: Fetch products for each section (parallel fetching)
  const productsQueries = useQueries({
    queries: sections.map((section: WishlistSection) => ({
      queryKey: queryKeys.wishlistProducts.list(section.id),
      queryFn: () => fetchWishlistProducts(user!.uid, carId!, section.id),
      staleTime: 1000 * 60 * 2,
      enabled: !!carId && !!user,
    })),
  });

  // Combine sections with their products
  const sectionsWithProducts = sections.map((section: WishlistSection, index: number) => ({
    ...section,
    products: (productsQueries[index]?.data as WishlistProduct[]) || [],
  }));

  const isLoading = sectionsLoading || productsQueries.some(q => q.isLoading);

  // Mutation: Add new section
  const addSectionMutation = useMutation({
    mutationFn: async (newSection: { name: string }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const docRef = await addDoc(
        collection(db, 'users', user.uid, 'cars', carId, 'wishlist_sections'),
        {
          name: newSection.name,
          created_at: serverTimestamp(),
        }
      );

      return { id: docRef.id, name: newSection.name };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wishlistSections.all });
    },
  });

  // Mutation: Delete section (with cascade delete of products)
  const deleteSectionMutation = useMutation({
    mutationFn: async (sectionId: string) => {
      if (!user || !carId) throw new Error('User or car not found');

      // First, delete all products in the section
      const productsRef = collection(
        db,
        'users', user.uid, 'cars', carId, 'wishlist_sections', sectionId, 'products'
      );
      const productsSnapshot = await getDocs(productsRef);

      const deletePromises = productsSnapshot.docs.map(productDoc =>
        deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'wishlist_sections', sectionId, 'products', productDoc.id))
      );
      await Promise.all(deletePromises);

      // Then delete the section
      await deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'wishlist_sections', sectionId));

      return sectionId;
    },
    onSuccess: (sectionId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wishlistSections.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.wishlistProducts.list(sectionId) });
    },
  });

  // Mutation: Update section
  const updateSectionMutation = useMutation({
    mutationFn: async ({ sectionId, updates }: { sectionId: string; updates: { name: string } }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const sectionRef = doc(db, 'users', user.uid, 'cars', carId, 'wishlist_sections', sectionId);
      await updateDoc(sectionRef, updates);

      return { id: sectionId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.wishlistSections.all });
    },
  });

  // Mutation: Add new product to section
  const addProductMutation = useMutation({
    mutationFn: async (newProduct: { sectionId: string; title: string; description: string | null; link: string | null; price: number | null }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const docRef = await addDoc(
        collection(db, 'users', user.uid, 'cars', carId, 'wishlist_sections', newProduct.sectionId, 'products'),
        {
          title: newProduct.title,
          description: newProduct.description,
          link: newProduct.link,
          price: newProduct.price,
          created_at: serverTimestamp(),
        }
      );

      return { id: docRef.id, sectionId: newProduct.sectionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.wishlistProducts.list(data.sectionId)
      });
    },
  });

  // Mutation: Update product
  const updateProductMutation = useMutation({
    mutationFn: async ({ productId, sectionId, updates }: { productId: string; sectionId: string; updates: Partial<WishlistProduct> }) => {
      if (!user || !carId) throw new Error('User or car not found');

      const productRef = doc(db, 'users', user.uid, 'cars', carId, 'wishlist_sections', sectionId, 'products', productId);
      await updateDoc(productRef, updates);

      return { id: productId, sectionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.wishlistProducts.list(data.sectionId)
      });
    },
  });

  // Mutation: Delete product
  const deleteProductMutation = useMutation({
    mutationFn: async ({ productId, sectionId }: { productId: string; sectionId: string }) => {
      if (!user || !carId) throw new Error('User or car not found');
      await deleteDoc(doc(db, 'users', user.uid, 'cars', carId, 'wishlist_sections', sectionId, 'products', productId));
      return { productId, sectionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.wishlistProducts.list(data.sectionId)
      });
    },
  });

  const refreshWishlist = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.wishlistSections.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.wishlistProducts.all });
  };

  return {
    // Data
    sections: sectionsWithProducts,
    isLoading,
    error: sectionsError,

    // Section mutations
    addSection: (name: string) =>
      addSectionMutation.mutate({ name }),
    addSectionAsync: (name: string) =>
      addSectionMutation.mutateAsync({ name }),
    isAddingSection: addSectionMutation.isPending,

    deleteSection: (sectionId: string) =>
      deleteSectionMutation.mutate(sectionId),
    isDeletingSection: deleteSectionMutation.isPending,

    updateSection: (sectionId: string, updates: { name: string }) =>
      updateSectionMutation.mutate({ sectionId, updates }),
    isUpdatingSection: updateSectionMutation.isPending,

    // Product mutations
    addProduct: (sectionId: string, product: { title: string; description: string | null; link: string | null; price: number | null }) =>
      addProductMutation.mutate({ sectionId, ...product }),
    addProductAsync: (sectionId: string, product: { title: string; description: string | null; link: string | null; price: number | null }) =>
      addProductMutation.mutateAsync({ sectionId, ...product }),
    isAddingProduct: addProductMutation.isPending,

    updateProduct: (productId: string, sectionId: string, updates: Partial<WishlistProduct>) =>
      updateProductMutation.mutate({ productId, sectionId, updates }),
    updateProductAsync: (productId: string, sectionId: string, updates: Partial<WishlistProduct>) =>
      updateProductMutation.mutateAsync({ productId, sectionId, updates }),
    isUpdatingProduct: updateProductMutation.isPending,

    deleteProduct: (productId: string, sectionId: string) =>
      deleteProductMutation.mutate({ productId, sectionId }),
    isDeletingProduct: deleteProductMutation.isPending,

    // Utilities
    refreshWishlist,
  };
}
