"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

const MAX_VALUES = 3;
const STAGE_CARD = "glass-strong flex w-full items-center gap-2 rounded-[24px] bg-white/90 py-2.5 pr-3 pl-4 text-left shadow-lg";

export function StageCardSkeleton() {
  return (
    <div aria-hidden="true" className={STAGE_CARD}>
      <div className="flex min-w-0 flex-1 divide-x divide-border">
        {[0, 1].map((index) => (
          <div key={index} className="min-w-0 flex-1 px-3 first:pl-0">
            <div className="flex h-4 items-center"><Skeleton className="h-2.5 w-14 max-w-full" /></div>
            <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-20 max-w-full" /></div>
          </div>
        ))}
      </div>
      <Skeleton className="mx-1 h-3 w-2 shrink-0" />
    </div>
  );
}

export interface StageCardValue {
  id: string;
  label: string;
  text: string;
  /** Without room for everything, the other values are cut before the short ones. */
  short?: boolean;
  leading?: ReactNode;
}

/**
 * Card over the 3D stage, in the home banner's place, with the first values of
 * what is focused. Without values it is a button to load them.
 */
export function StageCard({
  values,
  addLabel,
  onOpen,
}: {
  values: StageCardValue[];
  addLabel: string;
  onOpen: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="flex justify-center"
    >
      {values.length > 0 ? (
        <button
          type="button"
          onClick={onOpen}
          // More opaque than the other glass: it sits on the model, which can be dark.
          className={cn(STAGE_CARD, "pointer-events-auto motion-safe:active:scale-[0.98]")}
        >
          <span className="flex min-w-0 flex-1 divide-x divide-border">
            {values.slice(0, MAX_VALUES).map(({ id, label, text, short, leading }) => (
              <span
                key={id}
                className={cn("grow basis-auto px-3 first:pl-0 last:pr-0", short ? "min-w-0" : "min-w-20 shrink-[99999]")}
              >
                <span className="block truncate text-xs text-muted-foreground">{label}</span>
                <span className="flex items-center gap-1.5">
                  {leading}
                  <span className="truncate leading-tight font-bold">{text}</span>
                </span>
              </span>
            ))}
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </button>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          className="glass-strong bg-white/90 pointer-events-auto flex h-11 items-center gap-1.5 rounded-full pr-5 pl-4 text-sm font-semibold text-primary motion-safe:active:scale-[0.98]"
        >
          <Plus aria-hidden="true" className="size-4" /> {addLabel}
        </button>
      )}
    </motion.div>
  );
}
