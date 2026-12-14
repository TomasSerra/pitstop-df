# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PitStop is a vehicle (car or motorcycle) maintenance tracking PWA built with Next.js 16, React 19, TypeScript, and Firebase (Firestore + Auth). The home screen ("Mi auto" / "Mi moto") is an interactive 3D vehicle (react-three-fiber) with a banner summarizing the current car (tap → full-screen sheet with its general data): the user picks a section of the car (Motor, Frenos, …, Documentación), the camera animates to it and opens parts, and a panel lists that section's components with their status. Each component has a sheet with its status, history and "Registrar cambio", and its own data (specs) in a card over the 3D model. The Documentación section lists the car's paperwork (VTV, registro, seguro…) with expiry dates.

## Commands

```bash
pnpm dev          # Start development server (http://localhost:3000)
pnpm build        # Build for production
pnpm lint         # Run ESLint
pnpm start        # Start production server
pnpm test         # Run unit tests (vitest)
pnpm models:build # Rebuild public/models/*.glb from assets-src/{cars,motos}/ (Sketchfab glTF downloads, gitignored)
pnpm splash:build # Rebuild public/splash/*.png (iOS launch images) from lib/splash-screens.json
```

## Architecture

### Tech Stack
- **Framework**: Next.js 16 with App Router
- **Backend**: Firebase (Firestore for data, Firebase Auth for authentication)
- **State Management**: TanStack React Query for server state caching
- **UI**: shadcn/ui (new-york style) with Tailwind CSS v4
- **Forms**: controlled forms inside vaul Drawers (form `id` + footer button `form=`)
- **3D**: three + @react-three/fiber + @react-three/drei (`components/car3d/`). The user picks the vehicle's model (`Car.body_type`, `lib/car-body-types.ts`, filtered by vehicle type; missing or of another type = the type's first): cars `audi-a4.glb`, `porsche-911.glb` (CC BY 4.0); motorcycles `honda-twister-300.glb`, `yamaha-r1.glb` (Sketchfab Standard), all in `public/models/` (meshopt + webp, credited in Configuración), thumbnails per chassis color in `public/models/thumbs/<bodyType>/<color>.webp` (`bodyTypeThumb`) and 960×540 renders for the vehicle sheet in `public/models/heroes/<bodyType>/<color>.webp` (`bodyTypeHero`)
- **Motion**: `motion/react` for UI transitions; visual tokens (`.glass`, `.tile-3d`, `.btn-red`, `.badge-3d`) in `app/globals.css`

### Vehicle types
`lib/vehicle-types.ts` is the registry of vehicle types (`car`, `motorcycle`): label/noun, the sections each type shows (with per-type label/description/icon overrides on top of `SECTIONS`) and its document types. `Car.vehicle_type` (missing = `car`) picks it; UI code goes through `sectionsOf(type)` / `homeSectionsOf(type)` / `sectionConfig(id, type)`, never the global `SECTION_IDS`.
- The parts catalog is per type (`CATALOGS[type]`). A part id present in several types is the same item (same `cat_<id>` doc, same section) and survives a type change.
- Switching type hides, never deletes: `useGarage`/`useDocuments` drop components/services/documents that don't exist in the current type (`lib/vehicle-switch.ts`); `VehicleBasicsDrawer` lists them (`itemsHiddenBySwitch`) before saving, and they come back when switching back.
- Adding a type: an entry in `VEHICLE_TYPES`, its defs in `lib/parts-catalog.ts`, its models in `CAR_BODY_TYPES` + `VEHICLE_MODELS` (with a rig/model component if it moves differently), and its zones in `components/car3d/zones.ts`.

### Adding a vehicle / onboarding
- Vehicles have no name of their own: they are called brand + model everywhere, through `vehicleName(car)` (`lib/vehicle-types.ts`). Old docs may still hold an unused `name`.
- New vehicles are added with `VehicleStepperDialog` (`components/garage/vehicle-stepper.tsx`): 4 steps (type → brand/model/year → km, optional → 3D model and color). Full screen on mobile (`DrawerContent fullScreen`), a modal on desktop. Editing is done from `VehicleSheet`, section by section.
- The same stepper is the first-time onboarding: `OnboardingGate` in `app/(app)/layout.tsx` opens it (mode `onboarding`, skippable) for a user with no vehicles and no `onboarding_completed`; skipping or finishing sets it.
- Shared fields live in `components/garage/vehicle-fields.tsx`; validation in `lib/car-input.ts`.

### Optional vehicle data
Loaded after the onboarding, never asked by it. `lib/vehicle-details.ts` is the registry of every field (label, group, control, options, unit, copyable, shared by default); forms, section cards and "Compartir ficha" are built from it.
- Each field lives in one place, its `group` (can differ per vehicle type): `general` (plate, chassis number, trim) or a section (engine, gearbox, brake type, paint code…). Data of a specific part (tires, oil, battery) belongs to that part, not here.
- `VehicleSheet` (`components/garage/vehicle-sheet.tsx`) shows the general data: full screen on mobile, a modal on desktop. It stays open under the short sheets that edit each part (`vehicle-edit-drawers.tsx`: `VehicleBasicsDrawer`, `VehicleLookDrawer`, `KmDrawer`); there is no form with everything together. Opened from the home banner and from Configuración.
- `SectionDetailsCard` shows a section's data over the 3D stage (never inside the parts panel), only for sections with fields. `CarScene`'s `topCard` lowers the framing on phones so the card doesn't cover the part.
- `ComponentSpecsCard` is the same card (`StageCard`) for an open part: its `specs`, viewed and edited from there.
- `VehicleDetailsDrawer` views/edits a list of fields and writes only the ones that changed (`null` = empty).
- Adding a field: its key in `VehicleDetails` and its entry in `VEHICLE_DETAILS`.

### Data Layer
- **Firebase config**: `lib/firebase/config.ts` - Singleton Firebase app initialization
- **Auth context**: `lib/firebase/auth-context.tsx` - Client-side auth with navigation guards
- **Query keys**: `lib/query-keys.ts` - Type-safe hierarchical query key factory
- **Custom hooks**: `lib/hooks/` - TanStack Query hooks
  - `use-car.ts` - Cars list and current car selection
  - `use-car-mutations.ts` - Add/edit/delete car (cascade), update km
  - `use-onboarding.ts` - First-time onboarding flag (`users/{uid}.onboarding_completed`)
  - `use-garage.ts` - Components + services of a car with derived status, and their mutations
  - `use-user-settings.ts` - Alert thresholds
  - `use-documents.ts` - Car paperwork (VTV, registro, seguro…) with expiry status, and its mutations
  - `use-wishlist.ts` - Wishlist sections/products
- **Parts catalog**: `lib/parts-catalog.ts` (fixed parts per section with suggested intervals and name aliases) + `lib/garage-parts.ts` (merges catalog with stored components; never-registered parts are "virtual" with id `cat_<partId>`, and the doc is created with that id on the first change/edit)
- **Installed part**: a component's `brand`/`model` (red text in the list and in its sheet) always come from its last service, set on read by `withInstalledPart` (`lib/garage-parts.ts`). They are only changed through the history; old component docs may still hold unused values.
- **Documents**: `lib/documents.ts` (document types with usual validity, expiry status using `critical_days`, sorting)
- **Domain helpers**: `lib/sections.ts` (7 fixed car sections + keyword mapping; `HOME_SECTION_IDS` adds `documentacion`, a home/3D section that holds documents, not components), `lib/utils/component-status.ts` (next due / status), `lib/utils/format.ts` (es-AR formatting), `lib/part-icons.tsx`
- **Migration**: `lib/migration/` - one-time move from legacy `maintenances`/`collections` to `components`/`services` (runs in the `(app)` layout when `schema_version < 2`; legacy data is kept)

### Firestore Structure
```
users/{userId}
  ├── current_car_id: string
  ├── onboarding_completed: boolean   (first-time onboarding done or skipped)
  ├── settings: { critical_km, critical_days }
  └── cars/{carId}
        ├── brand, model, year, current_km, vehicle_type (car|motorcycle), body_type,
        │   chassis_color, schema_version (2), migration_reviewed,
        │   optional (lib/vehicle-details.ts): plate, vin, trim, engine, displacement_cc, power_hp, fuel,
        │   engine_number, gearbox, final_drive, front_brake, rear_brake, abs, paint_code
        ├── components/{componentId}   section, name, catalog_id, icon, specs[], interval_km/days,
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

`DrawerBar` and `DrawerFooter` (`components/ui/drawer.tsx`) are pinned above/below the scrolling content only as direct children of `DrawerContent`.

### Icons (thiings.co)
Every section and every item inside a section (catalog parts in `lib/parts-catalog.ts`, document types in `lib/documents.ts`) shows a 3D illustration from [thiings.co](https://www.thiings.co) (free tier, credited in Configuración). **Whenever a new section or a new item within a section is added, look up the matching icon on thiings.co** instead of reusing a loosely related one:
1. Search: `GET https://www.thiings.co/api/trpc/object.searchItems?batch=1&input=<urlencoded {"0":{"json":{"query":"<english term>"}}}>` → each result has `id`, `name`, `fileId`.
2. Download `https://thiings-assets.com/i/<fileId>/320.avif` and convert it to `public/icons/parts/<key>.webp` (320×320, keeps alpha; e.g. Pillow `Image.open(...).save(..., "WEBP", quality=82)`).
3. Add `<key>` to `BASE_ICONS` in `lib/part-icons.tsx` (with a Lucide fallback), point the item's `icon` / `iconKey` at it, and add a `NAME_RULES` keyword if user-named components should pick it up.

### 3D car models
- `scripts/build-car-models.mjs` (gltf-transform) prunes logos, splits meshes holding both sides of the vehicle into `_L`/`_R` nodes, names the materials the app uses (`paint_body` is tinted with the chassis color, `caliper`/`brake_rotor` glow for Frenos, `glass`), normalizes every model (cars 4.65 m long, motorcycles 3.4 units so they fill the stage like a car; wheels on y=0, front towards +Z, left towards +X; `rotateY` turns a source that faces elsewhere) and compresses it. `--inspect` prints the resulting node tree; a missing source is skipped.
  - Motorcycle sources merge many parts into one mesh, so `parts` rules split it by connected islands: each island is matched by material/node regex and a `where` box on its normalized center (`ahead` = in front of the raked steering axis) and moved into a `pit_<part>` node (`byAxle` → `_F`/`_R`, `bySide` → `_L`/`_R`, `_remove` drops it). `rig-moto.ts` picks these nodes up.
  - Paint baked into a texture (the R1) is recolored with `liveryMasks`: the matching hue is turned gray and stored as a mask in the alpha channel; `paint_livery*` materials multiply it by the chassis color at runtime (`model-shared.tsx`).
- `components/car3d/vehicle-models.ts` holds one config per model, discriminated by `vehicleType`: node regexes for the rig, engine bay/battery position, camera/anchor overrides per section on top of the type's zones (`getZone(section, bodyType)` in `zones.ts`). The Porsche has no opening bonnet: `pose.bonnet` scrubs its spoiler animation clip instead.
- Rigs build the pivots at load time: `rig-car.ts` (`bonnet`, `boot`, `door_*`, `steer_F*`, `wheel_*`, `caliper_*`) and `rig-moto.ts` (`steer` on the raked steering axis, `wheel_F/R`, `caliper_F/R`, `seat`, `panel_L/R`, plus static `engine`/`chain`/`rear_suspension` groups). `car-model.tsx` / `moto-model.tsx` animate them from the section's `VehiclePose`; `vehicle-model.tsx` picks one by type. Shared materials, glow and tap handling live in `model-shared.tsx`.
- Adding a model: drop its glTF in `assets-src/{cars,motos}/<dir>/`, add it to `MODELS` in the build script, `CAR_BODY_TYPES` (with its credit and vehicle type) and `VEHICLE_MODELS`, run `pnpm models:build --inspect` to set its node regexes, and capture its 480×270 thumbnails, one per chassis color: the dev-only page `/dev/thumbs?model=<id>&color=<color>` renders it and `window.captureThumb(zoom, cx, cy)` returns the PNG data URL (save it as webp).
- Its 960×540 heroes come from the same page with `&stage=1920` and `captureThumb(zoom, cx, cy, 960)`; leave a margin around the vehicle. Used so far: audi `(1.6, 0.459, 0.496)`, porsche `(1.6, 0.461, 0.491)`, honda `(1.05, 0.462, 0.478)`, yamaha `(1.1, 0.458, 0.4955)`.

### PWA launch screen
- iOS: one `apple-touch-startup-image` per screen size, listed in `lib/splash-screens.json` and generated by `scripts/build-splash.mjs`. A new iPhone/iPad size needs an entry there + `pnpm splash:build`.
- `AuthSplash` (`lib/firebase/auth-context.tsx`) continues that image: keep its logo size and the page background (`globals.css`) in sync with the script.
- Android builds its own from `manifest.json` (icon + `background_color`, white like the icon).

### Query invalidation
Use query key factory from `lib/query-keys.ts`:
```typescript
queryClient.invalidateQueries({ queryKey: queryKeys.cars.all })
queryClient.invalidateQueries({ queryKey: queryKeys.components.list(carId) })
queryClient.invalidateQueries({ queryKey: queryKeys.services.list(carId) })
```

### Types
Core types in `lib/types.ts`: `Car` (any vehicle; `vehicle_type` says which), `CarComponent`, `ServiceRecord`, `CarDocument`, `SpecProperty`, `UserSettings`, `SectionId`, wishlist types

## Environment Variables

Copy `.env.example` to `.env.local` and configure Firebase credentials:
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
