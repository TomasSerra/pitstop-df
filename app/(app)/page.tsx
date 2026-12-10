"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Focus, Plus, Pointer, RotateCcw } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { CarBanner } from "@/components/garage/car-banner";
import { CarFormDrawer } from "@/components/garage/car-form-drawer";
import { CarDetailDrawer } from "@/components/garage/car-detail-drawer";
import { DocumentsPanel } from "@/components/garage/documents-panel";
import { Button } from "@/components/ui/button";
import { ComponentCard } from "@/components/garage/component-card";
import { ComponentDetail } from "@/components/garage/component-detail";
import { ServiceFormDrawer } from "@/components/garage/service-form-drawer";
import {
  EmptyPanel,
  NextServiceCard,
  ReviewMigrationCard,
  SectionGrid,
  type SectionSummary,
} from "@/components/garage/home-panels";
import type { SectionLabel } from "@/components/car3d/car-scene";
import { useAuth } from "@/lib/firebase/auth-context";
import { useCar } from "@/lib/hooks/use-car";
import { useDocuments } from "@/lib/hooks/use-documents";
import { useGarage, type ComponentWithStatus, type GaragePart } from "@/lib/hooks/use-garage";
import { buildSectionParts } from "@/lib/garage-parts";
import { useUserSettings } from "@/lib/hooks/use-user-settings";
import { PartIcon } from "@/lib/part-icons";
import {
  DOCUMENTS_SECTION_ID,
  HOME_SECTIONS,
  SECTIONS,
  SECTION_IDS,
  isHomeSectionId,
  type HomeSectionId,
  type SectionId,
} from "@/lib/sections";
import { worstStatus } from "@/lib/utils/component-status";
import { formatAgo, formatExpiry } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

const CarScene = dynamic(() => import("@/components/car3d/car-scene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <div className="h-24 w-3/4 animate-pulse rounded-full bg-gradient-to-r from-accent via-white to-accent" />
    </div>
  ),
});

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

function SheetHandle() {
  return (
    <div className="flex shrink-0 justify-center pt-2.5 pb-2">
      <div className="h-1.5 w-12 rounded-full bg-muted-foreground/20" />
    </div>
  );
}

function isUrgent(c: ComponentWithStatus) {
  return c.statusInfo.kmRemaining !== null || c.statusInfo.daysRemaining !== null;
}

function HomeContent() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { loading: authLoading } = useAuth();
  const { currentCar, isLoading: carLoading } = useCar();
  const { settings } = useUserSettings();
  const { components, services, isLoading } = useGarage(currentCar, settings);
  const { documents, alerts: documentAlerts, isLoading: documentsLoading } = useDocuments(currentCar, settings);

  // Every section lists all its catalog parts (registered or not) plus custom ones.
  const partsBySection = useMemo(
    () =>
      Object.fromEntries(
        SECTION_IDS.map((id) => [id, buildSectionParts(id, components, settings)])
      ) as Record<SectionId, GaragePart[]>,
    [components, settings]
  );

  const sParam = params.get("s");
  const cParam = params.get("c");
  const selectedComponent: GaragePart | null = useMemo(() => {
    if (!cParam) return null;
    for (const id of SECTION_IDS) {
      const found = partsBySection[id].find((p) => p.id === cParam);
      if (found) return found;
    }
    const other = components.find((c) => c.id === cParam);
    return other ? { ...other, virtual: false } : null;
  }, [cParam, partsBySection, components]);
  // `focus` is what the 3D stage shows (any home section); `section` is only set for car sections.
  const focus: HomeSectionId | null = isHomeSectionId(sParam) ? sParam : selectedComponent?.section ?? null;
  const section: SectionId | null = focus && focus !== DOCUMENTS_SECTION_ID ? focus : null;

  const [resetKey, setResetKey] = useState(0);
  const [viewRotated, setViewRotated] = useState(false);
  const [addCarOpen, setAddCarOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [carDetailOpen, setCarDetailOpen] = useState(false);
  const pushedInApp = useRef(0);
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

  const goBack = () => {
    if (pushedInApp.current > 0) {
      pushedInApp.current -= 1;
      router.back();
    } else {
      router.replace(cParam && section ? `${pathname}?s=${section}` : pathname, { scroll: false });
    }
  };

  const bySection = useMemo(() => {
    const map = Object.fromEntries(SECTION_IDS.map((id) => [id, [] as ComponentWithStatus[]])) as Record<
      SectionId,
      ComponentWithStatus[]
    >;
    for (const c of components) if (c.section) map[c.section].push(c);
    return map;
  }, [components]);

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
    const car = Object.fromEntries(
      SECTION_IDS.map((id) => {
        const list = bySection[id];
        const days = list.map((c) => c.statusInfo.daysSince).filter((d): d is number => d !== null);
        return [
          id,
          {
            status: worstStatus(list.map((c) => c.statusInfo.status)),
            count: list.length,
            total: partsBySection[id].length,
            lastDays: days.length ? Math.min(...days) : null,
          } satisfies SectionSummary,
        ];
      })
    ) as Record<SectionId, SectionSummary>;
    return { ...car, [DOCUMENTS_SECTION_ID]: docs } as Record<HomeSectionId, SectionSummary>;
  }, [bySection, partsBySection, documents.length, documentsStatus]);

  const labels = useMemo(
    () =>
      ({
        ...Object.fromEntries(
        SECTION_IDS.map((id) => [
          id,
          {
            status: summaries[id].status,
            subtitle: summaries[id].count
              ? formatAgo(summaries[id].lastDays) ?? "Sin registros"
              : "Sin registros",
          } satisfies SectionLabel,
        ])
        ),
        [DOCUMENTS_SECTION_ID]: { status: documentsStatus, subtitle: documentsSubtitle },
      }) as Record<HomeSectionId, SectionLabel>,
    [summaries, documentsStatus, documentsSubtitle]
  );

  const unassigned = components.filter((c) => !c.section).length;
  const showReview = !!currentCar && (unassigned > 0 || (components.length > 0 && !currentCar.migration_reviewed));
  const nextOverall = components.find(isUrgent) ?? null;
  const sectionParts = section ? partsBySection[section] : [];
  const registeredParts = sectionParts.filter((p) => !p.virtual);
  const pendingParts = sectionParts.filter((p) => p.virtual);

  const loading = authLoading || carLoading || (currentCar && (isLoading || documentsLoading));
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

  const garageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const sheetScrollRef = useRef<HTMLDivElement>(null);
  const wasSheet = useRef(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  useLayoutEffect(() => {
    const returningHome = wasSheet.current && !sheet;
    wasSheet.current = sheet;
    if (isDesktop || (!sheet && !returningHome)) return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [isDesktop, sheet]);

  useLayoutEffect(() => {
    if (!sheet) return;
    garageRef.current?.scrollTo({ top: 0, behavior: "instant" });
    sheetScrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
    setSheetExpanded(false);
  }, [sheet, focus, cParam]);

  const panelAnimation = sheet ? {} : panelMotion;
  const panelClass = sheet ? undefined : "glass-strong rounded-[32px]";
  const sheetBody = "px-4 pt-1 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:px-5";

  const header =
    mode === "component" && selectedComponent ? (
      <AppHeader
        onBack={goBack}
        title={selectedComponent.name}
        subtitle={section ? SECTIONS[section].label : "Sin sección"}
      />
    ) : mode === "section" && section ? (
      <AppHeader
        onBack={goBack}
        leading={<PartIcon iconKey={SECTIONS[section].icon} size="sm" />}
        title={SECTIONS[section].label}
        subtitle={labels[section].subtitle}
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
    <div className={cn("overflow-x-clip", !sheet && "pb-safe-nav")}>
      {header}

      <div
        ref={garageRef}
        onScroll={sheet ? (event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          const maxScroll = scrollHeight - clientHeight;
          setSheetExpanded(maxScroll > 0 && scrollTop >= maxScroll - 1);
        } : undefined}
        data-focused={mode !== "home"}
        className={cn(
          "garage-layout mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-8 lg:px-8",
          sheet && "fixed inset-x-0 bottom-0 top-[var(--app-header-space)] flex touch-pan-y flex-col overflow-x-hidden overflow-y-auto overscroll-contain scrollbar-none [overflow-anchor:none]",
        )}
      >
        {/* 3D stage */}
        <div className={cn("lg:self-start", sheet && "sticky top-0 mb-4 shrink-0")}>
          {/* `isolate` keeps the stage's own layers (hotspot labels, banner) inside it,
              so the panel sheet always covers them. */}
          <div className="relative isolate h-[var(--garage-stage-height)]">
            <div className="absolute inset-0">
              <CarScene
                section={focus}
                mobile={!isDesktop}
                allowTouchScroll={sheet}
                labels={labels}
                resetKey={resetKey}
                onViewRotatedChange={setViewRotated}
                onSelect={(id) => go({ s: id })}
              />
            </div>
            {/* Car summary over the stage; tap to see and edit every field. */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto max-w-md px-4 lg:max-w-lg">
              <AnimatePresence>
                {mode === "home" && currentCar && (
                  <CarBanner key="car-banner" car={currentCar} onOpen={() => setCarDetailOpen(true)} />
                )}
              </AnimatePresence>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center">
              <AnimatePresence mode="wait">
                {mode === "home" && !viewRotated ? (
                  <motion.div key="hint" {...panelMotion} className="glass-strong flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium">
                    <Pointer aria-hidden="true" className="size-4 text-primary" /> Tocá una parte del auto
                  </motion.div>
                ) : (
                  <motion.button
                    key="reset"
                    {...panelMotion}
                    type="button"
                    onClick={() => {
                      setResetKey((k) => k + 1);
                      if (mode === "section" || mode === "documents") goBack();
                    }}
                    className="glass-strong pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-primary"
                  >
                    {mode === "home" ? (
                      <><Focus aria-hidden="true" className="size-4" /> Volver a encuadrar</>
                    ) : (
                      <><RotateCcw aria-hidden="true" className="size-4" /> 360°</>
                    )}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* The outer scroller raises the sheet. Its content scrolls once the sheet reaches its height limit. */}
        <div
          ref={panelRef}
          data-slot={sheet ? "garage-sheet" : undefined}
          className={cn(
            "relative z-10",
            sheet
              ? "glass-strong glass-modal mx-4 mt-auto flex max-h-[calc(100%-0.75rem)] shrink-0 flex-col overflow-clip rounded-[32px] backdrop-filter-none"
              : "px-4 pt-4 lg:max-h-[var(--garage-stage-height)] lg:overflow-y-auto lg:overscroll-contain lg:px-0 lg:pt-0 lg:[overflow-anchor:none] lg:[scrollbar-gutter:stable]",
          )}
        >
          {sheet && <SheetHandle />}
          <div
            ref={sheetScrollRef}
            className={cn(
              sheet && "min-h-0 flex-auto scrollbar-none [overflow-anchor:none]",
              sheet && (sheetExpanded ? "overflow-x-hidden overflow-y-auto" : "overflow-clip"),
            )}
          >
            {loading ? (
              <div className="grid grid-cols-3 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="tile-3d h-28 animate-pulse rounded-[22px]" />
                ))}
              </div>
            ) : !currentCar ? (
              <EmptyPanel className="pointer-events-auto space-y-3 text-base">
                <p className="text-lg font-semibold text-foreground">Sumá tu primer auto</p>
                <p>Registrá tu auto para empezar a seguir sus mantenimientos.</p>
                <Button size="lg" className="w-full" onClick={() => setAddCarOpen(true)}>
                  <Plus /> Agregar mi auto
                </Button>
              </EmptyPanel>
            ) : (
              // Remount across panel layouts. Within a layout, reset scroll after the old panel fades.
              <AnimatePresence
                key={sheet ? "sheet" : "inline"}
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
                ) : mode === "section" && section ? (
                  <motion.div key={`s-${section}`} {...panelAnimation} className={panelClass}>
                    <div className={cn("space-y-4", sheet ? sheetBody : "p-4 sm:p-5")}>
                      <div className="flex items-center gap-3">
                        <PartIcon iconKey={SECTIONS[section].icon} size="md" />
                        <div className="min-w-0">
                          <h2 className="text-lg font-bold leading-tight">Piezas de {SECTIONS[section].label.toLowerCase()}</h2>
                          <p className="text-sm text-muted-foreground">{SECTIONS[section].description}</p>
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
                            {registeredParts.length ? "Sin registrar" : `Piezas de ${SECTIONS[section].label.toLowerCase()}`}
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
                  <motion.div key="home" {...panelMotion} className="space-y-4">
                    {showReview && <ReviewMigrationCard unassigned={unassigned} />}
                    <SectionGrid summaries={summaries} active={focus} onSelect={(id) => go({ s: id })} />
                    <NextServiceCard
                      component={nextOverall}
                      onOpen={() => nextOverall && go({ s: nextOverall.section, c: nextOverall.id })}
                    />
                    {components.length === 0 && (
                      <EmptyPanel>Elegí una parte del auto y registrá el último cambio de cada pieza para empezar.</EmptyPanel>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>

      <CarFormDrawer open={addCarOpen} onOpenChange={setAddCarOpen} />
      {currentCar && <CarDetailDrawer open={carDetailOpen} onOpenChange={setCarDetailOpen} car={currentCar} />}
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
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}
