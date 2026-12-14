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
    onboarding: (userId: string) => [...queryKeys.user.all, 'onboarding', userId] as const,
  },

  // Car-related queries
  cars: {
    all: ['cars'] as const,
    lists: () => [...queryKeys.cars.all, 'list'] as const,
    list: (userId: string) => [...queryKeys.cars.lists(), userId] as const,
    details: () => [...queryKeys.cars.all, 'detail'] as const,
    detail: (carId: string) => [...queryKeys.cars.details(), carId] as const,
  },

  // Components of a car (Motor > Bujías, ...)
  components: {
    all: ['components'] as const,
    list: (carId: string) => [...queryKeys.components.all, 'list', carId] as const,
    summary: (carId: string, uid: string) => [...queryKeys.components.list(carId), 'summary', uid] as const,
    section: (carId: string, uid: string, section: string) =>
      [...queryKeys.components.list(carId), 'section', uid, section] as const,
    detail: (carId: string, uid: string, id: string) =>
      [...queryKeys.components.list(carId), 'detail', uid, id] as const,
  },

  // Service history of a car (flat, one query for the whole timeline)
  services: {
    all: ['services'] as const,
    list: (carId: string) => [...queryKeys.services.all, 'list', carId] as const,
    forComponents: (carId: string, uid: string, ids: readonly string[]) =>
      [...queryKeys.services.list(carId), 'components', uid, ids] as const,
  },

  // Paperwork of a car (VTV, registro, seguro…)
  documents: {
    all: ['documents'] as const,
    list: (carId: string) => [...queryKeys.documents.all, 'list', carId] as const,
    summary: (carId: string, uid: string) => [...queryKeys.documents.list(carId), 'summary', uid] as const,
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
