"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { preload } from "react-dom";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Focus, Plus, Pointer } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { CarBanner } from "@/components/garage/car-banner";
import { VehicleStepperDialog } from "@/components/garage/vehicle-stepper";
import { DocumentsPanel } from "@/components/garage/documents-panel";
import { GarageSheet } from "@/components/garage/garage-sheet";
import { Button } from "@/components/ui/button";
import { ComponentCard } from "@/components/garage/component-card";
import { ComponentDetail } from "@/components/garage/component-detail";
import { ComponentSpecsCard } from "@/components/garage/component-specs-card";
import { SectionDetailsCard } from "@/components/garage/section-details-card";
import { ServiceFormDrawer } from "@/components/garage/service-form-drawer";
import { VehicleSheet } from "@/components/garage/vehicle-sheet";
import {
  EmptyPanel,
  NextServiceCard,
  ReviewMigrationCard,
  SectionGrid,
  type SectionSummary,
} from "@/components/garage/home-panels";
import type { SectionLabel } from "@/components/car3d/car-scene";
import { CarStageBoundary, CarStageLoading } from "@/components/car3d/car-stage-loading";
import { useAuth } from "@/lib/firebase/auth-context";
import { useCar } from "@/lib/hooks/use-car";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useGarage, type ComponentWithStatus, type GaragePart } from "@/lib/hooks/use-garage";
import { buildSectionParts } from "@/lib/garage-parts";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { PartIcon } from "@/lib/part-icons";
import { updateScrollTopFade } from "@/lib/scroll-top-fade";
import { DOCUMENTS_SECTION_ID, HOME_SECTIONS, type HomeSectionId, type SectionId } from "@/lib/sections";
import {
  VEHICLE_TYPES,
  hasSection,
  isHomeSectionIdFor,
  ofTheVehicle,
  sectionConfig,
  vehicleTypeOf,
} from "@/lib/vehicle-types";
import { detailsOf } from "@/lib/vehicle-details";
import { worstStatus } from "@/lib/utils/component-status";
import { formatAgo, formatExpiry } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import { getCarBodyType, getVehicleModelUrl, type CarBodyType } from "@/lib/car-body-types";

const loadCarScene = () => import("@/components/car3d/car-scene");
const CarScene = dynamic(loadCarScene, { ssr: false });

const panelMotion = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { type: "spring" as const, stiffness: 320, damping: 32 },
};

function useIsDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

function isUrgent(c: ComponentWithStatus) {
  return c.statusInfo.kmRemaining !== null || c.statusInfo.daysRemaining !== null;
}

function HomeContent() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: carLoading, error: carError } = useCar();
  const { settings } = useUserSettings();
  const { components, services, isLoading } = useGarage(currentCar, settings);
  const { documents, alerts: documentAlerts, isLoading: documentsLoading } = useDocuments(currentCar, settings);
  const vehicleType = vehicleTypeOf(currentCar);
  const sectionIds = VEHICLE_TYPES[vehicleType].sections;

  // Every section lists all its catalog parts (registered or not) plus custom ones.
  const partsBySection = useMemo(
    () =>
      Object.fromEntries(
        sectionIds.map((id) => [id, buildSectionParts(id, components, vehicleType, settings)])
      ) as Partial<Record<SectionId, GaragePart[]>>,
    [components, settings, sectionIds, vehicleType]
  );

  const sParam = params.get("s");
  const cParam = params.get("c");
  const selectedComponent: GaragePart | null = useMemo(() => {
    if (!cParam) return null;
    for (const id of sectionIds) {
      const found = partsBySection[id]?.find((p) => p.id === cParam);
      if (found) return found;
    }
    const other = components.find((c) => c.id === cParam);
    return other ? { ...other, virtual: false } : null;
  }, [cParam, partsBySection, components, sectionIds]);
  // `focus` is what the 3D stage shows (any home section); `section` is only set for vehicle sections.
  const focus: HomeSectionId | null = isHomeSectionIdFor(vehicleType, sParam)
    ? sParam
    : hasSection(vehicleType, selectedComponent?.section)
      ? selectedComponent.section
      : null;
  const section: SectionId | null = focus && focus !== DOCUMENTS_SECTION_ID ? focus : null;
  const hasDetailsCard = !!section && detailsOf(section, vehicleType).length > 0;

  const [resetKey, setResetKey] = useState(0);
  const [viewRotated, setViewRotated] = useState(false);
  const [addCarOpen, setAddCarOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const pushedInApp = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageScrollOffset = useRef(0);
  const isDesktop = useIsDesktop();

  // History is kept shallow: home → section → component. Moving to a sibling
  // (another section, another component) replaces the entry instead of pushing,
  // so "back" never walks through every part visited and returns to the start.
  const depth = cParam ? 2 : sParam ? 1 : 0;
  const go = useCallback(
    (next: { s?: HomeSectionId | null; c?: string | null }) => {
      const q = new URLSearchParams();
      if (next.s) q.set("s", next.s);
      if (next.c) q.set("c", next.c);
      const qs = q.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      const nextDepth = next.c ? 2 : next.s ? 1 : 0;
      if (nextDepth > depth) {
        pushedInApp.current += 1;
        if (!isDesktop && depth === 0) {
          stageScrollOffset.current = Math.min(window.scrollY, stageRef.current?.offsetHeight ?? 0);
          // Disable restoration on the home entry before leaving it. Safari can
          // restore the old position after the section's layout has committed.
          const history = window.history;
          const restoration = history.scrollRestoration;
          history.scrollRestoration = "manual";
          history.pushState(null, "", url);
          history.scrollRestoration = restoration;
        } else {
          router.push(url, { scroll: false });
        }
      } else {
        router.replace(url, { scroll: false });
      }
    },
    [router, pathname, depth, isDesktop]
  );

  // Back from the browser/OS lands on home: nothing pushed in-app remains.
  useEffect(() => {
    if (depth === 0) pushedInApp.current = 0;
  }, [depth]);

  const goBack = useCallback(() => {
    if (pushedInApp.current > 0) {
      pushedInApp.current -= 1;
      router.back();
    } else {
      router.replace(cParam && section ? `${pathname}?s=${section}` : pathname, { scroll: false });
    }
  }, [cParam, pathname, router, section]);

  const bySection = useMemo(() => {
    const map = Object.fromEntries(sectionIds.map((id) => [id, [] as ComponentWithStatus[]])) as Partial<
      Record<SectionId, ComponentWithStatus[]>
    >;
    for (const c of components) if (c.section) map[c.section]?.push(c);
    return map;
  }, [components, sectionIds]);

  const documentsStatus = worstStatus(documents.map((d) => d.statusInfo.status));
  const documentsSubtitle = documentAlerts.length
    ? formatExpiry(documentAlerts[0].statusInfo.daysRemaining)
    : documents.length
      ? `${documents.length} ${documents.length === 1 ? "documento" : "documentos"}`
      : "Sin cargar";

  const summaries = useMemo(() => {
    const docs: SectionSummary = {
      status: documentsStatus,
      count: documents.length,
      total: documents.length,
      lastDays: null,
      caption: documents.length ? `${documents.length} ${documents.length === 1 ? "cargado" : "cargados"}` : "Sin cargar",
    };
    const vehicle = Object.fromEntries(
      sectionIds.map((id) => {
        const list = bySection[id] ?? [];
        const days = list.map((c) => c.statusInfo.daysSince).filter((d): d is number => d !== null);
        return [
          id,
          {
            status: worstStatus(list.map((c) => c.statusInfo.status)),
            count: list.length,
            total: partsBySection[id]?.length ?? 0,
            lastDays: days.length ? Math.min(...days) : null,
          } satisfies SectionSummary,
        ];
      })
    ) as Partial<Record<SectionId, SectionSummary>>;
    return { ...vehicle, [DOCUMENTS_SECTION_ID]: docs } as Partial<Record<HomeSectionId, SectionSummary>>;
  }, [bySection, partsBySection, documents.length, documentsStatus, sectionIds]);

  const labels = useMemo(
    () =>
      ({
        ...Object.fromEntries(
        sectionIds.map((id) => [
          id,
          {
            status: summaries[id]?.status ?? "unknown",
            subtitle: summaries[id]?.count
              ? formatAgo(summaries[id]?.lastDays ?? null) ?? "Sin registros"
              : "Sin registros",
          } satisfies SectionLabel,
        ])
        ),
        [DOCUMENTS_SECTION_ID]: { status: documentsStatus, subtitle: documentsSubtitle },
      }) as Partial<Record<HomeSectionId, SectionLabel>>,
    [summaries, documentsStatus, documentsSubtitle, sectionIds]
  );

  const unassigned = components.filter((c) => !c.section).length;
  const showReview = !!currentCar && (unassigned > 0 || (components.length > 0 && !currentCar.migration_reviewed));
  const nextOverall = components.find(isUrgent) ?? null;
  const sectionParts = (section && partsBySection[section]) || [];
  const sectionInfo = section ? sectionConfig(section, vehicleType) : null;
  const registeredParts = sectionParts.filter((p) => !p.virtual);
  const pendingParts = sectionParts.filter((p) => p.virtual);

  const vehicleLoading = authLoading || carLoading;
  const showVehicle = !vehicleLoading && (!carError || !!currentCar);
  const bodyType = showVehicle ? getCarBodyType(currentCar?.body_type, vehicleType).id : null;
  const [scene, setScene] = useState<{ bodyType: CarBodyType | null; ready: boolean }>({ bodyType, ready: false });
  if (scene.bodyType !== bodyType) setScene({ bodyType, ready: false });
  const modelReady = scene.bodyType === bodyType && scene.ready;
  const handleModelReady = useCallback(() => {
    setScene((current) => (current.bodyType === bodyType ? { bodyType, ready: true } : current));
  }, [bodyType]);

  useEffect(() => {
    if (!authLoading && carLoading) {
      // The dynamic component handles any import error when the stage is rendered.
      void loadCarScene().catch(() => {});
    }
  }, [authLoading, carLoading]);

  if (bodyType && !modelReady) {
    // Match Three.js FileLoader's fetch so it can reuse the in-flight request.
    preload(getVehicleModelUrl(bodyType), { as: "fetch", crossOrigin: "anonymous" });
  }

  const loading = vehicleLoading || (currentCar && (isLoading || documentsLoading));
  const mode: "home" | "section" | "documents" | "component" = selectedComponent
    ? "component"
    : section
      ? "section"
      : focus === DOCUMENTS_SECTION_ID
        ? "documents"
        : "home";

  // Mobile, focused on a section/component: the stage stays put and the panel
  // scrolls over it as a sheet (see the scroll layer below).
  const sheet = !isDesktop && mode !== "home";

  const panelRef = useRef<HTMLDivElement>(null);
  const wasSheet = useRef(false);

  useLayoutEffect(() => {
    const returningHome = wasSheet.current && !sheet;
    wasSheet.current = sheet;
    if (isDesktop || (!sheet && !returningHome)) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    const offset = stageScrollOffset.current;
    stageScrollOffset.current = 0;
    if (sheet && offset > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stageRef.current?.animate(
        [{ translate: `0 ${-offset}px` }, { translate: "0 0" }],
        { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  }, [isDesktop, sheet]);

  const panelAnimation = sheet ? {} : panelMotion;
  const panelClass = sheet ? undefined : "glass-strong rounded-[32px]";
  const sheetBody = "px-4 pt-1 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:px-5";

  const panelContent = (
    loading ? (
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="tile-3d h-28 animate-pulse rounded-[22px]" />
        ))}
      </div>
    ) : !currentCar ? (
      <EmptyPanel className="pointer-events-auto space-y-3 text-base">
        <p className="text-lg font-semibold text-foreground">Sumá tu primer vehículo</p>
        <p>Registrá tu auto o tu moto para empezar a seguir sus mantenimientos.</p>
        <Button size="lg" className="w-full" onClick={() => setAddCarOpen(true)}>
          <Plus /> Agregar mi vehículo
        </Button>
      </EmptyPanel>
    ) : (
      <AnimatePresence
        mode="wait"
        onExitComplete={() => {
          if (!sheet && panelRef.current) panelRef.current.scrollTop = 0;
        }}
      >
        {mode === "component" && selectedComponent ? (
          <motion.div key={`c-${selectedComponent.id}`} {...panelAnimation} className={panelClass}>
            <div className={sheet ? "px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" : "p-5"}>
              <ComponentDetail
                car={currentCar}
                component={selectedComponent}
                services={services}
                onDeleted={goBack}
              />
            </div>
          </motion.div>
        ) : mode === "documents" ? (
          <motion.div key="documents" {...panelAnimation} className={panelClass}>
            <div className={sheet ? sheetBody : "p-4 sm:p-5"}>
              <DocumentsPanel car={currentCar} documents={documents} />
            </div>
          </motion.div>
        ) : mode === "section" && section && sectionInfo ? (
          <motion.div key={`s-${section}`} {...panelAnimation} className={panelClass}>
            <div className={cn("space-y-4", sheet ? sheetBody : "p-4 sm:p-5")}>
              <div className="flex items-center gap-3">
                <PartIcon iconKey={sectionInfo.icon} size="md" />
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-tight">Piezas de {sectionInfo.label.toLowerCase()}</h2>
                  <p className="text-sm text-muted-foreground">{sectionInfo.description}</p>
                </div>
              </div>
              <Button size="lg" className="w-full" onClick={() => setServiceOpen(true)}>
                <Plus /> Registrar cambio
              </Button>
              {registeredParts.length > 0 && (
                <div className="space-y-2">
                  <h3 className="px-1 text-sm font-semibold text-muted-foreground">Tus piezas</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    {registeredParts.map((c) => (
                      <ComponentCard key={c.id} component={c} onClick={() => go({ s: section, c: c.id })} />
                    ))}
                  </div>
                </div>
              )}
              {pendingParts.length > 0 && (
                <div className="space-y-2">
                  <h3 className="px-1 text-sm font-semibold text-muted-foreground">
                    {registeredParts.length ? "Sin registrar" : `Piezas de ${sectionInfo.label.toLowerCase()}`}
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    {pendingParts.map((c) => (
                      <ComponentCard key={c.id} component={c} onClick={() => go({ s: section, c: c.id })} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="home" {...panelMotion} initial={isDesktop ? panelMotion.initial : false} className="space-y-4">
            {showReview && <ReviewMigrationCard unassigned={unassigned} />}
            <NextServiceCard
              component={nextOverall}
              settings={settings}
              onOpen={() => nextOverall && go({ s: nextOverall.section, c: nextOverall.id })}
            />
            <SectionGrid
              vehicleType={vehicleType}
              summaries={summaries}
              active={focus}
              animateEntrance={isDesktop}
              onSelect={(id) => go({ s: id })}
            />
            {components.length === 0 && (
              <EmptyPanel>
                Elegí una parte {ofTheVehicle(vehicleType)} y registrá el último cambio de cada pieza para empezar.
              </EmptyPanel>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    )
  );

  const header =
    mode === "component" && selectedComponent ? (
      <AppHeader
        onBack={goBack}
        title={selectedComponent.name}
        subtitle={sectionInfo ? sectionInfo.label : "Sin sección"}
      />
    ) : mode === "section" && section && sectionInfo ? (
      <AppHeader
        onBack={goBack}
        leading={<PartIcon iconKey={sectionInfo.icon} size="sm" />}
        title={sectionInfo.label}
        subtitle={labels[section]?.subtitle ?? null}
      />
    ) : mode === "documents" ? (
      <AppHeader
        onBack={goBack}
        leading={<PartIcon iconKey={HOME_SECTIONS.documentacion.icon} size="sm" />}
        title={HOME_SECTIONS.documentacion.label}
        subtitle={documentsSubtitle}
      />
    ) : (
      <AppHeader />
    );

  return (
    <div className={cn("overflow-x-clip lg:h-dvh lg:overflow-clip lg:pb-0", !sheet && "pb-safe-nav")}>
      {header}

      <div className="garage-layout mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-8 lg:px-8">
        {/* Keep the scene outside the sheet's scroll viewport so its bleed stays visible. */}
        <div
          ref={stageRef}
          className={cn("lg:self-start", sheet && "fixed inset-x-0 top-[var(--app-header-space)]")}
        >
          <div className="relative isolate">
            <div
              className={cn(
                "pointer-events-none inset-x-0 top-0 z-20 mx-auto max-w-md px-4 lg:max-w-lg",
                vehicleType === "motorcycle" && mode === "home" ? "relative lg:absolute" : "absolute",
              )}
            >
              {/* One card at a time: the vehicle's on the home, the data of the open section or part otherwise. */}
              <AnimatePresence mode="wait">
                {showVehicle && currentCar && mode === "home" ? (
                  <CarBanner key="car-banner" car={currentCar} onOpen={() => setVehicleOpen(true)} />
                ) : showVehicle && currentCar && mode === "section" && section && hasDetailsCard ? (
                  <SectionDetailsCard key={`details-${section}`} car={currentCar} section={section} />
                ) : showVehicle && currentCar && mode === "component" && selectedComponent ? (
                  <ComponentSpecsCard
                    key={`specs-${selectedComponent.id}`}
                    car={currentCar}
                    component={selectedComponent}
                  />
                ) : null}
              </AnimatePresence>
            </div>
            <div className="relative h-[var(--garage-stage-height)]">
              <CarStageBoundary bodyType={bodyType}>
                {bodyType && (
                  <div inert={!modelReady} className={cn("absolute inset-0", !modelReady && "opacity-0")}>
                    <CarScene
                      section={focus}
                      mobile={!isDesktop}
                      topCard={hasDetailsCard || mode === "component"}
                      chassisColor={currentCar?.chassis_color}
                      bodyType={bodyType}
                      labels={labels}
                      resetKey={resetKey}
                      onViewRotatedChange={setViewRotated}
                      onSelect={(id) => go({ s: id })}
                      onReady={handleModelReady}
                    />
                  </div>
                )}
                {(vehicleLoading || (bodyType && !modelReady)) && <CarStageLoading />}
                <div inert={!modelReady} className={cn("pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center", !modelReady && "invisible")}>
                  <AnimatePresence mode="wait">
                    {modelReady && mode === "home" && (!viewRotated ? (
                      <motion.div key="hint" {...panelMotion} className="glass-strong flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium">
                        <Pointer aria-hidden="true" className="size-4 text-primary" /> Tocá una parte {ofTheVehicle(vehicleType)}
                      </motion.div>
                    ) : (
                      <motion.button
                        key="reset"
                        {...panelMotion}
                        type="button"
                        onClick={() => setResetKey((k) => k + 1)}
                        className="glass-strong pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-primary"
                      >
                        <Focus aria-hidden="true" className="size-4" /> Volver a encuadrar
                      </motion.button>
                    ))}
                  </AnimatePresence>
                </div>
              </CarStageBoundary>
            </div>
          </div>
        </div>

        {!sheet && (
          <div
            ref={panelRef}
            onScroll={updateScrollTopFade}
            className={cn(
              "relative z-10 px-4 pt-4 lg:h-[calc(100dvh-var(--app-header-space)-env(safe-area-inset-bottom))] lg:overflow-y-auto lg:overscroll-contain lg:[overflow-anchor:none] lg:[scrollbar-gutter:stable]",
              // Give panel shadows room inside the scrollport while keeping the cards aligned to the grid.
              "lg:-mx-8 lg:px-8 lg:pt-0 lg:pb-8",
              isDesktop && mode !== "home" && "scroll-top-fade",
            )}
          >
            {panelContent}
          </div>
        )}
        <AnimatePresence>
          {sheet && (
            <GarageSheet
              key="garage-sheet"
              viewKey={`${mode}:${focus ?? ""}:${cParam ?? ""}`}
              stageRef={stageRef}
            >
              {panelContent}
            </GarageSheet>
          )}
        </AnimatePresence>
      </div>

      <VehicleStepperDialog open={addCarOpen} onOpenChange={setAddCarOpen} />
      {currentCar && <VehicleSheet open={vehicleOpen} onOpenChange={setVehicleOpen} car={currentCar} />}
      {currentCar && (
        <ServiceFormDrawer
          open={serviceOpen}
          onOpenChange={setServiceOpen}
          car={currentCar}
          parts={sectionParts}
          onSaved={(id) => go({ s: section, c: id })}
        />
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={
      <>
        <AppHeader />
        <div className="garage-layout mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-8 lg:px-8">
          <div className="relative h-[var(--garage-stage-height)]">
            <CarStageLoading />
          </div>
        </div>
      </>
    }>
      <HomeContent />
    </Suspense>
  );
}
