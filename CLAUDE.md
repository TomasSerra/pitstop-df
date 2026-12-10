# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PitStop is a car maintenance tracking PWA built with Next.js 16, React 19, TypeScript, and Firebase (Firestore + Auth). The home screen ("Mi auto") is an interactive 3D car (react-three-fiber) with a banner summarizing the current car (tap → edit all its data): the user picks a section of the car (Motor, Frenos, …, Documentación), the camera animates to it and opens parts, and a panel lists that section's components with their status. Each component has a sheet with specs, history and "Registrar cambio". The Documentación section lists the car's paperwork (VTV, registro, seguro…) with expiry dates.

## Commands

```bash
pnpm dev          # Start development server (http://localhost:3000)
pnpm build        # Build for production
pnpm lint         # Run ESLint
pnpm start        # Start production server
pnpm test         # Run unit tests (vitest)
pnpm models:build # Rebuild public/models/*.glb from assets-src/cars/ (Sketchfab glTF downloads, gitignored)
```

## Architecture

### Tech Stack
- **Framework**: Next.js 16 with App Router
- **Backend**: Firebase (Firestore for data, Firebase Auth for authentication)
- **State Management**: TanStack React Query for server state caching
- **UI**: shadcn/ui (new-york style) with Tailwind CSS v4
- **Forms**: controlled forms inside vaul Drawers (form `id` + footer button `form=`)
- **3D**: three + @react-three/fiber + @react-three/drei (`components/car3d/`). The user picks the car's model (`Car.body_type`, `lib/car-body-types.ts`; missing = first, `audi_a4`): `public/models/audi-a4.glb` and `porsche-911.glb` (meshopt + webp, CC BY 4.0, credited in Configuración), thumbnails in `public/models/thumbs/`
- **Motion**: `motion/react` for UI transitions; visual tokens (`.glass`, `.tile-3d`, `.btn-red`, `.badge-3d`) in `app/globals.css`

### Data Layer
- **Firebase config**: `lib/firebase/config.ts` - Singleton Firebase app initialization
- **Auth context**: `lib/firebase/auth-context.tsx` - Client-side auth with navigation guards
- **Query keys**: `lib/query-keys.ts` - Type-safe hierarchical query key factory
- **Custom hooks**: `lib/hooks/` - TanStack Query hooks
  - `use-car.ts` - Cars list and current car selection
  - `use-car-mutations.ts` - Add/edit/delete car (cascade), update km
  - `use-garage.ts` - Components + services of a car with derived status, and their mutations
  - `use-user-settings.ts` - Alert thresholds
  - `use-documents.ts` - Car paperwork (VTV, registro, seguro…) with expiry status, and its mutations
  - `use-wishlist.ts` - Wishlist sections/products
- **Parts catalog**: `lib/parts-catalog.ts` (fixed parts per section with suggested intervals and name aliases) + `lib/garage-parts.ts` (merges catalog with stored components; never-registered parts are "virtual" with id `cat_<partId>`, and the doc is created with that id on the first change/edit)
- **Documents**: `lib/documents.ts` (document types with usual validity, expiry status using `critical_days`, sorting)
- **Domain helpers**: `lib/sections.ts` (7 fixed car sections + keyword mapping; `HOME_SECTION_IDS` adds `documentacion`, a home/3D section that holds documents, not components), `lib/utils/component-status.ts` (next due / status), `lib/utils/format.ts` (es-AR formatting), `lib/part-icons.tsx`
- **Migration**: `lib/migration/` - one-time move from legacy `maintenances`/`collections` to `components`/`services` (runs in the `(app)` layout when `schema_version < 2`; legacy data is kept)

### Firestore Structure
```
users/{userId}
  ├── current_car_id: string
  ├── settings: { critical_km, critical_days }
  └── cars/{carId}
        ├── name, brand, model, year, current_km, schema_version (2), migration_reviewed
        ├── components/{componentId}   section, name, catalog_id, brand, model, icon, specs[], interval_km/days,
        │                              last_service_date/km, next_due_km/date, legacy_ids
        ├── services/{serviceId}       component_id, section, date, km, brand, model, cost, notes
        ├── documents/{documentId}     type (vtv|licencia|seguro|cedula|patente|gnc|otro), name, number,
        │                              issue_date, expiry_date, notes
        ├── wishlist_sections/{id}/products/{id}
        └── maintenances, collections/{id}/items   (legacy, read only by the migration)
```

Security rules live in `firestore.rules` (deployed with `firebase deploy --only firestore:rules`). Every new subcollection needs its own `match` block there, or reads/writes are denied.

### Route Structure
- `app/(app)/` - Protected routes (main app after login)
  - `page.tsx` - 3D car home ("Mi auto"). URL state: `/?s=<section>` focuses a section (`s=documentacion` → documents panel), `&c=<componentId>` opens the component sheet (canvas stays mounted)
  - `historial/` - Timeline (by month) + calendar of services and due dates
  - `configuracion/` - Settings: cars, alert thresholds, account, credits
    - `configuracion/migracion/` - Review sections of migrated components
    - `configuracion/wishlist/` - Wishlist
- Old routes `/calendar`, `/collections`, `/profile`, `/mi-auto/*` redirect (next.config.mjs)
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

### Icons (thiings.co)
Every section and every item inside a section (catalog parts in `lib/parts-catalog.ts`, document types in `lib/documents.ts`) shows a 3D illustration from [thiings.co](https://www.thiings.co) (free tier, credited in Configuración). **Whenever a new section or a new item within a section is added, look up the matching icon on thiings.co** instead of reusing a loosely related one:
1. Search: `GET https://www.thiings.co/api/trpc/object.searchItems?batch=1&input=<urlencoded {"0":{"json":{"query":"<english term>"}}}>` → each result has `id`, `name`, `fileId`.
2. Download `https://thiings-assets.com/i/<fileId>/320.avif` and convert it to `public/icons/parts/<key>.webp` (320×320, keeps alpha; e.g. Pillow `Image.open(...).save(..., "WEBP", quality=82)`).
3. Add `<key>` to `BASE_ICONS` in `lib/part-icons.tsx` (with a Lucide fallback), point the item's `icon` / `iconKey` at it, and add a `NAME_RULES` keyword if user-named components should pick it up.

### 3D car models
- `scripts/build-car-models.mjs` (gltf-transform) prunes logos, splits meshes holding both sides of the car into `_L`/`_R` nodes, names the materials the app uses (`paint_body` is tinted with the chassis color, `caliper`/`brake_rotor` glow for Frenos, `glass`), normalizes every car to 4.65 m long, wheels on y=0, front towards +Z, left towards +X, and compresses it. `--inspect` prints the resulting node tree.
- `components/car3d/car-models.ts` holds one config per model: node regexes for bonnet/boot/doors/wheels/brakes, engine bay position, camera/anchor overrides per section (`getZone(section, bodyType)` in `zones.ts`). The Porsche has no opening bonnet: `pose.bonnet` scrubs its spoiler animation clip instead.
- `components/car3d/rig-car.ts` builds the hinge pivots at load time (`bonnet`, `boot`, `door_*`, `steer_F*`, `wheel_*`, `caliper_*`), which `car-model.tsx` animates from the section's `CarPose`.
- Adding a model: drop its glTF in `assets-src/cars/<dir>/`, add it to `CARS` in the build script, `CAR_BODY_TYPES` (with its credit) and `CAR_MODELS`, run `pnpm models:build`, and capture a 480×270 thumbnail.

### Query invalidation
Use query key factory from `lib/query-keys.ts`:
```typescript
queryClient.invalidateQueries({ queryKey: queryKeys.cars.all })
queryClient.invalidateQueries({ queryKey: queryKeys.components.list(carId) })
queryClient.invalidateQueries({ queryKey: queryKeys.services.list(carId) })
```

### Types
Core types in `lib/types.ts`: `Car`, `CarComponent`, `ServiceRecord`, `CarDocument`, `SpecProperty`, `UserSettings`, `SectionId`, wishlist types

## Environment Variables

Copy `.env.example` to `.env.local` and configure Firebase credentials:
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
