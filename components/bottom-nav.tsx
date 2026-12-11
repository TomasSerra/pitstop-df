"use client";

import { Car, History, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Motorbike } from "@/components/icons/motorbike";
import { useVehicleType } from "@/lib/hooks/use-car";
import { myVehicle } from "@/lib/vehicle-types";
import { cn } from "@/lib/utils";

/** Navigation entries; the home one follows the current vehicle ("Mi auto" / "Mi moto"). */
function useNavItems() {
  const vehicleType = useVehicleType();
  return [
    { href: "/", icon: vehicleType === "motorcycle" ? Motorbike : Car, label: myVehicle(vehicleType) },
    { href: "/historial", icon: History, label: "Historial" },
    { href: "/configuracion", icon: Settings, label: "Configuración" },
  ];
}

function isActiveHref(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Desktop navigation, shown in the header instead of the bottom bar. */
export function HeaderNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const navItems = useNavItems();
  return (
    <nav aria-label="Navegación principal" className={cn("glass-strong rounded-full p-1", className)}>
      <ul className="flex items-center gap-1">
        {navItems.map((item) => {
          const isActive = isActiveHref(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors active:scale-95",
                  isActive ? "text-primary" : "text-muted-foreground hover:bg-white/50 hover:text-foreground"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="header-nav-active"
                    className="absolute inset-0 rounded-full bg-gradient-to-b from-white to-accent/70 shadow-[inset_0_1px_0_#fff,0_6px_14px_-8px_rgba(224,22,43,0.45)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon className="relative size-[18px]" strokeWidth={isActive ? 2.4 : 2} />
                <span className="relative">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  const navItems = useNavItems();
  const pathname = usePathname();
  const params = useSearchParams();
  const navRef = useRef<HTMLElement>(null);
  // On the home, a focused section/component gets the whole screen: the nav slides away.
  const hidden = pathname === "/" && (params.has("s") || params.has("c"));

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let tap: { origin: Touch; link: HTMLAnchorElement } | undefined;

    function start(event: TouchEvent) {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      tap = event.touches.length === 1 && link ? { origin: event.touches[0], link } : undefined;
    }

    function moved(touch: Touch) {
      return !tap || touch.identifier !== tap.origin.identifier ||
        Math.hypot(touch.clientX - tap.origin.clientX, touch.clientY - tap.origin.clientY) > 8;
    }

    function move(event: TouchEvent) {
      if (event.touches.length !== 1 || moved(event.touches[0])) cancel();
    }

    function end(event: TouchEvent) {
      const link = tap?.link;
      const touch = event.changedTouches[0];
      const valid = link && touch && !moved(touch);
      cancel();
      if (!valid || nav?.inert || event.defaultPrevented) return;

      // WebKit can swallow a synthesized click while the page coasts.
      if (event.cancelable) event.preventDefault();
      link.click();
    }

    function cancel() {
      tap = undefined;
    }

    nav.addEventListener("touchstart", start, { passive: true });
    nav.addEventListener("touchmove", move, { passive: true });
    nav.addEventListener("touchend", end, { passive: false });
    nav.addEventListener("touchcancel", cancel);
    return () => {
      nav.removeEventListener("touchstart", start);
      nav.removeEventListener("touchmove", move);
      nav.removeEventListener("touchend", end);
      nav.removeEventListener("touchcancel", cancel);
    };
  }, []);

  return (
    <motion.nav
      ref={navRef}
      aria-label="Navegación principal"
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      initial={false}
      animate={hidden ? { y: "calc(100% + 40px)", opacity: 0 } : { y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      className="glass-strong fixed inset-x-0 lg:hidden bottom-[calc(env(safe-area-inset-bottom)+12px)] z-40 mx-auto w-[calc(100%-32px)] max-w-md touch-none rounded-[28px] px-2 py-1.5"
    >
      <ul className="flex items-stretch justify-between">
        {navItems.map((item) => {
          const isActive = isActiveHref(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 rounded-[22px] py-2 text-xs font-medium transition-colors active:scale-95",
                  isActive ? "text-primary" : "text-muted-foreground hover:bg-white/50 hover:text-foreground"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-[22px] bg-gradient-to-b from-white to-accent/70 shadow-[inset_0_1px_0_#fff,0_6px_14px_-8px_rgba(224,22,43,0.45)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon className="relative size-6" strokeWidth={isActive ? 2.4 : 2} />
                <span className="relative">{item.label}</span>
                {isActive && (
                  <span className="absolute -bottom-0.5 h-1 w-8 rounded-full bg-primary" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </motion.nav>
  );
}
