"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion } from "motion/react";
import Image from "next/image";
import { AUTH_EDGE_COLOR } from "@/lib/auth-theme";

/**
 * Shared background + brand for the public auth pages. Installed on iOS, svh leaves
 * out the status bar and the logo ends up under its blur: lvh is the full screen,
 * and the extra top padding clears the blur when the form is taller than that.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div data-auth-shell className="relative isolate flex min-h-svh [@media(display-mode:standalone)]:min-h-lvh w-full items-center justify-center px-5 pt-[max(1.5rem,env(safe-area-inset-top))] [@media(display-mode:standalone)]:pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] short:pt-[max(0.75rem,env(safe-area-inset-top))] short:pb-[max(0.75rem,env(safe-area-inset-bottom))] short:[@media(display-mode:standalone)]:pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      {/* Fixed and bleeding past the viewport so the glow also fills the safe areas
          (notch, home indicator). Its edges fade into the color that browsers
          paint around the page (status bar, toolbar), so there is no seam. */}
      <div
        aria-hidden
        className="pointer-events-none fixed -inset-y-24 inset-x-0 -z-10 overflow-hidden"
        style={{ "--auth-edge": AUTH_EDGE_COLOR } as CSSProperties}
      >
        <div className="absolute -right-24 -bottom-16 size-[30rem] rounded-full bg-[radial-gradient(circle,rgba(224,22,43,0.28),transparent_65%)] blur-2xl" />
        <div className="absolute inset-x-0 top-0 h-[12rem] bg-[linear-gradient(to_bottom,var(--auth-edge)_6rem,transparent)]" />
        <div className="absolute inset-x-0 bottom-0 h-[12rem] bg-[linear-gradient(to_top,var(--auth-edge)_6rem,transparent)]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 22 }}
        className="relative w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center short:mb-4 tiny:flex-row tiny:justify-center tiny:gap-3">
          <motion.div
            initial={{ rotate: -8, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 14, delay: 0.1 }}
            className="mb-3 tiny:mb-0"
          >
            <Image
              src="/logo.png"
              alt=""
              width={235}
              height={168}
              priority
              className="h-24 w-auto short:h-14 tiny:h-10 drop-shadow-[0_8px_18px_rgba(220,38,38,0.22)]"
            />
          </motion.div>
          <h1 className="text-4xl font-bold tracking-tight short:text-3xl">
            Pit<span className="text-gradient-red">Stop</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground tiny:hidden">Tu auto, siempre en control</p>
        </div>
        {children}
      </motion.div>
    </div>
  );
}
