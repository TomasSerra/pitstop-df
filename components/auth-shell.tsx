"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import Image from "next/image";

/** Shared background + brand for the public auth pages. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-svh w-full items-center justify-center overflow-hidden p-6">
      <div className="pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-[radial-gradient(circle,rgba(255,65,82,0.35),transparent_65%)] blur-2xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 size-[30rem] rounded-full bg-[radial-gradient(circle,rgba(224,22,43,0.28),transparent_65%)] blur-2xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 22 }}
        className="relative w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <motion.div
            initial={{ rotate: -8, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 14, delay: 0.1 }}
            className="mb-3"
          >
            <Image
              src="/logo.png"
              alt=""
              width={235}
              height={168}
              priority
              className="h-24 w-auto drop-shadow-[0_8px_18px_rgba(220,38,38,0.22)]"
            />
          </motion.div>
          <h1 className="text-4xl font-bold tracking-tight">
            Pit<span className="text-gradient-red">Stop</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Tu auto, siempre en control</p>
        </div>
        {children}
      </motion.div>
    </div>
  );
}
