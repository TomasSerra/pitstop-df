# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PitStop is a car maintenance tracking web application built with Next.js 16, React 19, TypeScript, and Firebase (Firestore + Auth). Users can manage multiple vehicles and track maintenance records with service scheduling.

## Commands

```bash
pnpm dev          # Start development server (http://localhost:3000)
pnpm build        # Build for production
pnpm lint         # Run ESLint
pnpm start        # Start production server
```

## Architecture

### Tech Stack
- **Framework**: Next.js 16 with App Router
- **Backend**: Firebase (Firestore for data, Firebase Auth for authentication)
- **State Management**: TanStack React Query for server state caching
- **UI**: shadcn/ui (new-york style) with Tailwind CSS v4
- **Forms**: react-hook-form with zod validation

### Data Layer
- **Firebase config**: `lib/firebase/config.ts` - Singleton Firebase app initialization
- **Auth context**: `lib/firebase/auth-context.tsx` - Client-side auth with navigation guards
- **Query keys**: `lib/query-keys.ts` - Type-safe hierarchical query key factory
- **Custom hooks**: `lib/hooks/` - TanStack Query hooks with optimistic updates
  - `use-car.ts` - Car CRUD and current car selection
  - `use-collections.ts` - Maintenance categories management
  - `use-maintenance-records.ts` - Service history and scheduling
  - `use-user-settings.ts` - User preferences

### Firestore Structure
```
users/{userId}
  ├── current_car_id: string
  ├── settings: { critical_km, critical_days }
  └── cars/{carId}
        ├── name, brand, model, year, current_km
        ├── collections/{collectionId}
        │     └── items/{itemId}
        └── maintenance_records/{recordId}
```

### Route Structure
- `app/(app)/` - Protected routes (main app after login)
  - `page.tsx` - Dashboard with maintenance overview
  - `calendar/` - Calendar view of scheduled maintenance
  - `collections/` - Maintenance item categories
  - `profile/` - User settings
- `app/login/` and `app/register/` - Public auth pages

### Provider Hierarchy (app/layout.tsx)
```
AuthProvider → QueryProvider → App
```
Auth state drives query enabling - hooks use `enabled: !!user` pattern.

## Key Patterns

### Adding shadcn/ui components
```bash
npx shadcn@latest add <component-name>
```
Components go to `components/ui/`. Uses Lucide icons.

### Query invalidation
Use query key factory from `lib/query-keys.ts`:
```typescript
queryClient.invalidateQueries({ queryKey: queryKeys.cars.all })
queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.list(carId) })
```

### Types
Core types in `lib/types.ts`: `Car`, `MaintenanceRecord`, `Collection`, `MaintenanceItem`, `UserSettings`, `MaintenanceStatus`

## Environment Variables

Copy `.env.example` to `.env.local` and configure Firebase credentials:
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
