"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Focus, Plus, Pointer } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { CarBanner } from "@/components/garage/car-banner";
import { VehicleStepperDialog } from "@/components/garage/vehicle-stepper";
import { DocumentDetail, DocumentDetailSkeleton } from "@/components/garage/document-detail";
import { DocumentsPanel } from "@/components/garage/documents-panel";
import { GarageSheet } from "@/components/garage/garage-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ComponentCard, ComponentCardSkeleton } from "@/components/garage/component-card";
import { ComponentDetail, ComponentDetailSkeleton } from "@/components/garage/component-detail";
import { ComponentSpecsCard } from "@/components/garage/component-specs-card";
import { SectionDetailsCard } from "@/components/garage/section-details-card";
import { StageCardSkeleton } from "@/components/garage/stage-card";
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
import { CarStageLoading } from "@/components/car3d/car-stage-loading";
import { loadCarScene, useGarageStage } from "@/components/car3d/garage-stage";
import { documentTypesOf } from "@/lib/documents";
import { useAuth } from "@/lib/firebase/auth-context";
import { useCar } from "@/lib/hooks/use-car";
import { useDocuments, useDocumentsSummary } from "@/lib/hooks/use-documents";
import { useGarageSection, useGarageSummary, type GaragePart } from "@/lib/hooks/use-garage";
import { buildSectionParts, countSectionParts } from "@/lib/garage-parts";
import { catalogComponentId, partsOfSection } from "@/lib/parts-catalog";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { PartIcon } from "@/lib/part-icons";
import { updateScrollTopFade } from "@/lib/scroll-top-fade";
import { DOCUMENTS_SECTION_ID, HOME_SECTIONS, type HomeSectionId, type SectionId } from "@/lib/sections";
import type { DocumentTypeId } from "@/lib/types";
import {
  VEHICLE_TYPES,
  VEHICLE_TYPE_IDS,
  hasSection,
  isHomeSectionIdFor,
  ofTheVehicle,
  sectionConfig,
  vehicleTypeOf,
} from "@/lib/vehicle-types";
import { detailsOf } from "@/lib/vehicle-details";
import { worstStatus, type ComponentStatusInfo } from "@/lib/utils/component-status";
import { formatAgo, formatExpiry } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import { getCarBodyType, getVehicleModelUrl } from "@/lib/car-body-types";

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

function isUrgent(c: { statusInfo: ComponentStatusInfo }) {
  return c.statusInfo.kmRemaining !== null || c.statusInfo.daysRemaining !== null;
}

function SectionPartGroup({ title, pending, children }: { title: string; pending?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="px-1 text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className={cn("grid sm:grid-cols-2 lg:grid-cols-1", pending ? "gap-2" : "gap-3")}>
        {children}
      </div>
    </div>
  );
}

function HomeContent() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: carLoading, error: carError } = useCar();
  const vehicleLoading = authLoading || carLoading;
  const { settings } = useUserSettings();
  const componentSummary = useGarageSummary(currentCar, settings);
  const documentSummary = useDocumentsSummary(currentCar, settings);
  const sParam = params.get("s");
  const cParam = params.get("c");
  const dParam = params.get("d");
  const vehicleType = !currentCar && vehicleLoading
    ? VEHICLE_TYPE_IDS.find((type) => isHomeSectionIdFor(type, sParam)) ?? vehicleTypeOf(null)
    : vehicleTypeOf(currentCar);
  const sectionIds = VEHICLE_TYPES[vehicleType].sections;
  const requestedFocus = isHomeSectionIdFor(vehicleType, sParam) ? sParam : null;
  const showDocuments = requestedFocus === DOCUMENTS_SECTION_ID;
  const requestedComponent = showDocuments ? null : cParam;
  const requestedSection = requestedFocus === DOCUMENTS_SECTION_ID ? null
    : requestedFocus ?? sectionIds.find((id) =>
        requestedComponent && partsOfSection(id, vehicleType).some((part) => catalogComponentId(part.id) === requestedComponent)
      ) ?? null;
  const {
    components, services, isLoading: sectionLoading, historyLoading,
    error: sectionError, historyError, retryHistory, legacyLoading, legacyError, retryLegacy,
  } = useGarageSection(currentCar, settings, requestedSection, requestedComponent);
  const { documents, isLoading: documentsLoading, error: documentsError } =
    useDocuments(currentCar, settings, showDocuments);
  const sectionParts = useMemo(
    () => requestedSection
      ? buildSectionParts(requestedSection, components, vehicleType, settings).filter((part) =>
          !(part.virtual && part.catalog_id === "filtro_habitaculo" && (legacyLoading || legacyError)))
      : [],
    [requestedSection, components, vehicleType, settings, legacyLoading, legacyError]
  );
  const savedComponent = components.find((component) => component.id === requestedComponent);
  const selectedComponent: GaragePart | null = requestedComponent && !sectionLoading && !sectionError
    ? (savedComponent && savedComponent.section !== requestedSection
        ? { ...savedComponent, virtual: false }
        : sectionParts.find((part) => part.id === requestedComponent) ??
          (savedComponent ? { ...savedComponent, virtual: false } : null))
    : null;
  const focus = hasSection(vehicleType, selectedComponent?.section)
    ? selectedComponent.section
    : requestedFocus ?? requestedSection;
  const section: SectionId | null = focus && focus !== DOCUMENTS_SECTION_ID ? focus : null;
  const selectedDocumentType = focus === DOCUMENTS_SECTION_ID
    ? documentTypesOf(vehicleType).find((type) => type.id === dParam)
    : undefined;
  const hasDetailsCard = !!section && detailsOf(section, vehicleType).length > 0;

  const [addCarOpen, setAddCarOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const pushedInApp = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageScrollOffset = useRef(0);
  const isDesktop = useIsDesktop();

  // History is kept shallow: home → section → item. Moving to a sibling
  // replaces the entry instead of pushing.
  const depth = cParam || selectedDocumentType ? 2 : sParam ? 1 : 0;
  const go = useCallback(
    (next: { s?: HomeSectionId | null; c?: string | null; d?: DocumentTypeId }) => {
      const q = new URLSearchParams();
      if (next.s) q.set("s", next.s);
      if (next.c) q.set("c", next.c);
      if (next.d) q.set("d", next.d);
      const qs = q.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      const nextDepth = next.c || next.d ? 2 : next.s ? 1 : 0;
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
      const parent = (cParam && section) || (selectedDocumentType && DOCUMENTS_SECTION_ID);
      router.replace(parent ? `${pathname}?s=${parent}` : pathname, { scroll: false });
    }
  }, [cParam, pathname, router, section, selectedDocumentType]);

  const documentsCount = documentSummary?.length;
  const documentsStatus = worstStatus((documentSummary ?? []).map((d) => d.statusInfo.status));
  const documentAlert = documentSummary?.find(({ statusInfo }) =>
    statusInfo.status === "overdue" || statusInfo.status === "critical"
  );
  const documentsSubtitle = documentAlert ? formatExpiry(documentAlert.statusInfo.daysRemaining)
    : documentsCount ? `${documentsCount} ${documentsCount === 1 ? "documento" : "documentos"}`
    : documentsCount === 0 ? "Sin cargar" : "";

  const summaries = useMemo(() => {
    const result: Partial<Record<HomeSectionId, SectionSummary>> = {};
    if (documentsCount !== undefined) {
      result[DOCUMENTS_SECTION_ID] = {
        status: documentsStatus,
        count: documentsCount,
        total: documentsCount,
        lastDays: null,
        caption: documentsCount ? `${documentsCount} ${documentsCount === 1 ? "cargado" : "cargados"}` : "Sin cargar",
      };
    }
    if (componentSummary) {
      for (const id of sectionIds) {
        const list = componentSummary.filter((component) => component.section === id);
        const days = list.map((c) => c.statusInfo.daysSince).filter((d): d is number => d !== null);
        result[id] = {
          status: worstStatus(list.map((c) => c.statusInfo.status)),
          count: list.length,
          total: countSectionParts(id, list, vehicleType),
          lastDays: days.length ? Math.min(...days) : null,
        };
      }
    }
    return result;
  }, [componentSummary, documentsCount, documentsStatus, sectionIds, vehicleType]);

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
              : summaries[id] ? "Sin registros" : "",
          } satisfies SectionLabel,
        ])
        ),
        [DOCUMENTS_SECTION_ID]: { status: documentsStatus, subtitle: documentsSubtitle },
      }) as Partial<Record<HomeSectionId, SectionLabel>>,
    [summaries, documentsStatus, documentsSubtitle, sectionIds]
  );

  const unassigned = componentSummary?.filter((c) => !c.section).length ?? 0;
  const showReview = !!currentCar && (unassigned > 0 || (!!componentSummary?.length && !currentCar.migration_reviewed));
  const nextOverall = componentSummary?.find(isUrgent) ?? null;
  const sectionInfo = section ? sectionConfig(section, vehicleType) : null;
  const registeredParts = sectionParts.filter((p) => !p.virtual);
  const pendingParts = sectionParts.filter((p) => p.virtual);
  const sectionListLoading = vehicleLoading || sectionLoading || historyLoading || legacyLoading;
  const componentLoading = vehicleLoading || sectionLoading || (!selectedComponent && legacyLoading);
  const componentHistoryLoading = !!selectedComponent && !selectedComponent.virtual && (historyLoading || legacyLoading);
  const documentsPending = vehicleLoading || documentsLoading;
  const sectionSummary = section ? summaries[section] : undefined;
  const registeredPreviews = (componentSummary ?? registeredParts).filter((part) => part.section === section);
  const registeredPlaceholders = registeredPreviews.length;
  const componentPreview = requestedComponent ? componentSummary?.find(({ id }) => id === requestedComponent) : undefined;
  const pendingPlaceholders = section
    ? Math.max(0, (sectionSummary?.total ?? countSectionParts(section, components, vehicleType)) - registeredPlaceholders)
    : 0;
  const hasRegisteredParts = (sectionListLoading ? registeredPlaceholders : registeredParts.length) > 0;

  const showVehicle = !vehicleLoading && (!carError || !!currentCar);
  const bodyType = showVehicle ? getCarBodyType(currentCar?.body_type, vehicleType).id : null;
  const chassisColor = currentCar?.chassis_color;
  const topCard = hasDetailsCard || !!selectedComponent || (!!requestedComponent && componentLoading);
  const scene = useMemo(() => bodyType ? {
    bodyType,
    section: focus,
    mobile: !isDesktop,
    topCard,
    chassisColor,
    labels,
    onSelect: (id: HomeSectionId) => go({ s: id }),
  } : null, [bodyType, focus, isDesktop, topCard, chassisColor, labels, go]);
  const { setSlot, readyBodyType, viewRotated, resetView } = useGarageStage(scene);
  const modelReady = bodyType !== null && readyBodyType === bodyType;

  useEffect(() => {
    if (!authLoading && carLoading) {
      // The dynamic component handles any import error when the stage is rendered.
      void loadCarScene().catch(() => {});
    }
  }, [authLoading, carLoading]);

  useEffect(() => {
    if (!bodyType || modelReady) return;
    void import("@/components/car3d/use-vehicle-gltf")
      .then(({ preloadVehicleGLTF }) => preloadVehicleGLTF(getVehicleModelUrl(bodyType)))
      .catch(() => {});
  }, [bodyType, modelReady]);

  const mode = selectedDocumentType
    ? "document"
    : requestedComponent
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
    vehicleLoading && mode === "home" ? (
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="tile-3d h-28 animate-pulse rounded-[22px]" />
        ))}
      </div>
    ) : !vehicleLoading && !currentCar ? (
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
        {mode === "component" ? (
          <motion.div key={`c-${requestedComponent}`} {...panelAnimation} className={panelClass}>
            <div className={sheet ? "px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]" : "p-5"}>
              {componentLoading ? (
                <ComponentDetailSkeleton
                  hasProgress={componentPreview?.statusInfo.progress != null}
                  hasLastChange={!!componentPreview?.last_service_date}
                />
              ) : sectionError || (!selectedComponent && legacyError) ? (
                <EmptyPanel>No se pudo cargar el detalle de la pieza.</EmptyPanel>
              ) : selectedComponent && currentCar ? (
                <ComponentDetail
                  car={currentCar}
                  component={selectedComponent}
                  services={services}
                  historyLoading={componentHistoryLoading}
                  historyError={!selectedComponent.virtual && !!historyError}
                  onRetryHistory={() => void retryHistory()}
                  onDeleted={goBack}
                />
              ) : <EmptyPanel>No encontramos esta pieza.</EmptyPanel>}
            </div>
          </motion.div>
        ) : mode === "documents" || mode === "document" ? (
          <motion.div key={selectedDocumentType ? `d-${selectedDocumentType.id}` : "documents"} {...panelAnimation} className={panelClass}>
            <div className={sheet ? sheetBody : "p-4 sm:p-5"}>
              {!documentsPending && documentsError && documents.length === 0 ? (
                <EmptyPanel>No se pudo cargar la documentación.</EmptyPanel>
              ) : selectedDocumentType ? (
                documentsPending || !currentCar ? (
                  <DocumentDetailSkeleton
                    type={selectedDocumentType}
                    vehicleType={vehicleType}
                    knownEmpty={documentSummary?.every((doc) => doc.type !== selectedDocumentType.id) ?? false}
                  />
                ) : (
                  <DocumentDetail
                    key={currentCar.id}
                    car={currentCar}
                    type={selectedDocumentType}
                    documents={documents.filter((d) => d.type === selectedDocumentType.id)}
                  />
                )
              ) : (
                <DocumentsPanel
                  vehicleType={vehicleType}
                  documents={documents}
                  loading={documentsPending}
                  onSelect={(d) => go({ s: DOCUMENTS_SECTION_ID, d })}
                />
              )}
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
              <Button size="lg" className="w-full" disabled={vehicleLoading || sectionLoading || !!sectionError} onClick={() => setServiceOpen(true)}>
                <Plus /> Registrar cambio
              </Button>
              {legacyError && (
                <EmptyPanel>
                  No se pudieron cargar las piezas antiguas de esta sección.
                  <Button type="button" variant="ghost" onClick={() => void retryLegacy()}>Reintentar</Button>
                </EmptyPanel>
              )}
              {sectionError ? (
                <EmptyPanel>No se pudieron cargar las piezas de esta sección.</EmptyPanel>
              ) : (
                <>
                  {sectionListLoading && <span role="status" className="sr-only">Cargando piezas…</span>}
                  {hasRegisteredParts && (
                    <SectionPartGroup title="Tus piezas">
                      {sectionListLoading
                        ? registeredPreviews.map((part) => <ComponentCardSkeleton key={`loading-${part.id}`} status={part.statusInfo} />)
                        : registeredParts.map((c) => (
                          <ComponentCard key={c.id} component={c} onClick={() => go({ s: section, c: c.id })} />
                        ))}
                    </SectionPartGroup>
                  )}
                  {(sectionListLoading ? pendingPlaceholders : pendingParts.length) > 0 && (
                    <SectionPartGroup title={hasRegisteredParts ? "Sin registrar" : `Piezas de ${sectionInfo.label.toLowerCase()}`} pending>
                      {sectionListLoading
                        ? Array.from({ length: pendingPlaceholders }, (_, index) => <ComponentCardSkeleton key={index} virtual />)
                        : pendingParts.map((c) => (
                          <ComponentCard key={c.id} component={c} onClick={() => go({ s: section, c: c.id })} />
                        ))}
                    </SectionPartGroup>
                  )}
                </>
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
            {componentSummary?.length === 0 && (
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
    mode === "component" ? (
      <AppHeader
        onBack={goBack}
        title={componentLoading ? (
          <span className="flex h-[1lh] items-center">
            <span className="sr-only">Pieza</span>
            <Skeleton className="h-4 w-32 max-w-full" />
          </span>
        ) : selectedComponent?.name ?? "Pieza"}
        subtitle={sectionInfo ? sectionInfo.label : "Sin sección"}
      />
    ) : mode === "section" && section && sectionInfo ? (
      <AppHeader
        onBack={goBack}
        leading={<PartIcon iconKey={sectionInfo.icon} size="sm" />}
        title={sectionInfo.label}
        subtitle={labels[section]?.subtitle ?? null}
      />
    ) : mode === "document" && selectedDocumentType ? (
      <AppHeader onBack={goBack} title={selectedDocumentType.label} subtitle={HOME_SECTIONS.documentacion.label} />
    ) : mode === "documents" ? (
      <AppHeader
        onBack={goBack}
        leading={<PartIcon iconKey={HOME_SECTIONS.documentacion.icon} size="sm" />}
        title={HOME_SECTIONS.documentacion.label}
        subtitle={documentsSubtitle}
      />
    ) : (
      <AppHeader showVehicleSwitcher={!params.has("s") && !params.has("c") && !params.has("d")} />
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
                ) : (mode === "component" && componentLoading) || (mode === "section" && hasDetailsCard && vehicleLoading) ? (
                  <StageCardSkeleton key="loading-stage-card" />
                ) : null}
              </AnimatePresence>
            </div>
            <div className="relative h-[var(--garage-stage-height)]">
              <div ref={setSlot} className="absolute inset-0" />
              {vehicleLoading && <CarStageLoading />}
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
                      onClick={resetView}
                      className="glass-strong pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-primary"
                    >
                      <Focus aria-hidden="true" className="size-4" /> Volver a encuadrar
                    </motion.button>
                  ))}
                </AnimatePresence>
              </div>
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
              viewKey={`${mode}:${cParam ?? dParam ?? sParam ?? ""}`}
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
          partsLoading={sectionLoading || legacyLoading}
          partsHistoryLoading={historyLoading}
          partsHistoryError={!!historyError}
          onRetryPartsHistory={() => void retryHistory()}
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
