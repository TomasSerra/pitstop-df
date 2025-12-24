/**
 * Query key factory for type-safe, hierarchical query key management
 *
 * Structure: from generic to specific
 * Benefits:
 * - Type-safe with TypeScript
 * - Easy to invalidate at any level
 * - Clear hierarchy: all -> list -> detail
 * - Prevents key collisions between features
 */

export const queryKeys = {
  // User-related queries
  user: {
    all: ['user'] as const,
    current: () => [...queryKeys.user.all, 'current'] as const,
    preferences: (userId: string) => [...queryKeys.user.all, 'preferences', userId] as const,
    settings: (userId: string) => [...queryKeys.user.all, 'settings', userId] as const,
  },

  // Car-related queries
  cars: {
    all: ['cars'] as const,
    lists: () => [...queryKeys.cars.all, 'list'] as const,
    list: (userId: string) => [...queryKeys.cars.lists(), userId] as const,
    details: () => [...queryKeys.cars.all, 'detail'] as const,
    detail: (carId: string) => [...queryKeys.cars.details(), carId] as const,
  },

  // Maintenance records
  maintenance: {
    all: ['maintenance'] as const,
    lists: () => [...queryKeys.maintenance.all, 'list'] as const,
    list: (carId: string) => [...queryKeys.maintenance.lists(), carId] as const,
    detail: (recordId: string) => [...queryKeys.maintenance.all, 'detail', recordId] as const,
  },

  // Collections
  collections: {
    all: ['collections'] as const,
    lists: () => [...queryKeys.collections.all, 'list'] as const,
    list: (carId: string) => [...queryKeys.collections.lists(), carId] as const,
    detail: (collectionId: string) => [...queryKeys.collections.all, 'detail', collectionId] as const,
  },

  // Maintenance items (items within collections)
  maintenanceItems: {
    all: ['maintenanceItems'] as const,
    lists: () => [...queryKeys.maintenanceItems.all, 'list'] as const,
    list: (collectionId: string) => [...queryKeys.maintenanceItems.lists(), collectionId] as const,
    detail: (itemId: string) => [...queryKeys.maintenanceItems.all, 'detail', itemId] as const,
  },

  // Wishlist sections
  wishlistSections: {
    all: ['wishlistSections'] as const,
    lists: () => [...queryKeys.wishlistSections.all, 'list'] as const,
    list: (carId: string) => [...queryKeys.wishlistSections.lists(), carId] as const,
    detail: (sectionId: string) => [...queryKeys.wishlistSections.all, 'detail', sectionId] as const,
  },

  // Wishlist products (products within sections)
  wishlistProducts: {
    all: ['wishlistProducts'] as const,
    lists: () => [...queryKeys.wishlistProducts.all, 'list'] as const,
    list: (sectionId: string) => [...queryKeys.wishlistProducts.lists(), sectionId] as const,
    detail: (productId: string) => [...queryKeys.wishlistProducts.all, 'detail', productId] as const,
  },
} as const;
