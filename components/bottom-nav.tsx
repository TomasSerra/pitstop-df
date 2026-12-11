"use client";

import { Car, Heart, History, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { RegisterServiceButton } from "@/components/garage/register-service-button";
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
    { href: "/wishlist", icon: Heart, label: "Wishlist" },
    { href: "/configuracion", icon: Settings, label: "Configuración", mobileLabel: "Ajustes" },
  ];
}

function RegisterNavItem() {
  return (
    <li className="relative self-stretch">
      <div className="absolute top-2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <RegisterServiceButton />
      </div>
    </li>
  );
}

function isActiveHref(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Desktop navigation, shown in the header instead of the bottom bar. */
export function HeaderNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const navItems = useNavItems();
  return (
    <nav aria-label="Navegación principal" className={className}>
      <ul className="flex items-center gap-4 xl:gap-7">
        {navItems.map((item) => {
          const isActive = isActiveHref(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-11 items-center gap-1.5 whitespace-nowrap rounded-sm text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={isActive ? 2.4 : 2} />
                {item.label}
                {isActive && (
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BottomNav() {
  const [home, history, wishlist, settings] = useNavItems();
  const navItems = [home, history, null, wishlist, settings];
  const pathname = usePathname();
  const activeIndex = navItems.findIndex((item) => item && isActiveHref(pathname, item.href));
  const reduceMotion = useReducedMotion();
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
      tap = !event.defaultPrevented && event.touches.length === 1 && link ? { origin: event.touches[0], link } : undefined;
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
      className="fixed inset-x-0 lg:hidden bottom-[var(--mobile-nav-bottom)] z-40 mx-auto w-[calc(100%-32px)] max-w-md touch-none px-2 py-1.5"
    >
      <div aria-hidden="true" className="bottom-nav-surface glass-strong pointer-events-none absolute inset-0 rounded-[28px]" />
      <div className="relative">
        <motion.span
          aria-hidden="true"
          hidden={activeIndex < 0}
          initial={false}
          animate={activeIndex >= 0 ? { x: `${activeIndex * 100}%` } : undefined}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-[22px] bg-gradient-to-b from-white to-accent/70 shadow-[inset_0_1px_0_#fff,0_6px_14px_-8px_rgba(224,22,43,0.45)]"
        />
        <ul className="relative z-10 grid grid-cols-5 items-stretch">
          {navItems.map((item, index) => {
            if (!item) return <RegisterNavItem key="register" />;
            const isActive = index === activeIndex;
            const Icon = item.icon;
            return (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={item.label}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-0.5 rounded-[22px] py-2 text-xs font-medium transition-colors active:scale-95",
                    isActive ? "text-primary" : "text-muted-foreground hover:bg-white/50 hover:text-foreground"
                  )}
                >
                  <Icon className="size-6" strokeWidth={isActive ? 2.4 : 2} />
                  <span>{item.mobileLabel ?? item.label}</span>
                  {isActive && (
                    <span className="absolute -bottom-0.5 h-1 w-8 rounded-full bg-primary" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </motion.nav>
  );
}
