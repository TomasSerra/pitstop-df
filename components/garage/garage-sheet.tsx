"use client";

import { motion, useIsPresent, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { bindSheetSwipe } from "@/lib/sheet-swipe";

export function GarageSheet({
  children,
  onDismiss,
  stageRef,
  viewKey,
}: {
  children: ReactNode;
  onDismiss: () => void;
  stageRef: RefObject<HTMLDivElement | null>;
  viewKey: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const present = useIsPresent();

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const scroller = scrollRef.current;
    if (!sheet || !scroller) return;
    scroller.scrollTo({ top: 0, behavior: "instant" });
    return bindSheetSwipe(sheet, scroller, onDismiss, stageRef.current);
  }, [stageRef, onDismiss, viewKey]);

  return (
    <motion.div
      ref={scrollRef}
      initial={{ y: reducedMotion ? 0 : 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: reducedMotion ? 0 : 48, opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.14 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      inert={!present || undefined}
      className="pointer-events-none fixed inset-x-4 top-[max(calc(var(--app-header-space)+0.75rem),10dvh)] bottom-0 z-10 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-none rounded-t-[32px] scrollbar-none [overflow-anchor:none] lg:hidden"
    >
      {/* The space above the panel and its contents share a single scroll position. */}
      <div className="flex min-h-full flex-col pt-[min(calc(var(--garage-stage-height)+0.25rem),max(0px,calc(100svh-var(--app-header-space)-8rem)))]">
        <div
          ref={sheetRef}
          data-slot="garage-sheet"
          className="glass-strong glass-modal pointer-events-auto relative mt-auto flow-root rounded-[32px] backdrop-filter-none"
        >
          <div className="garage-sheet-touch-target glass-modal sticky top-0 z-10 flex justify-center rounded-t-[32px] pt-2.5 pb-2">
            <div className="h-1.5 w-12 rounded-full bg-muted-foreground/20" />
          </div>
          <div className="garage-sheet-touch-target relative">{children}</div>
        </div>
      </div>
    </motion.div>
  );
}
