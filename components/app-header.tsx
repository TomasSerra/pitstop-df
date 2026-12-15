"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HeaderNav } from "@/components/bottom-nav";
import { RegisterServiceButton } from "@/components/garage/register-service-button";
import { useCar } from "@/lib/hooks/use-car";
import { cn } from "@/lib/utils";
import { formatPlate } from "@/lib/vehicle-details";
import { vehicleName } from "@/lib/vehicle-types";

export function Logo({
  compact = false,
  tagline = true,
}: {
  compact?: boolean;
  tagline?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <Image
        src="/logo.png"
        alt="PitStop"
        width={235}
        height={168}
        priority
        className="h-12 w-auto shrink-0 drop-shadow-[0_4px_10px_rgba(220,38,38,0.18)]"
      />
      {!compact && (
        <div className="leading-tight">
          <p className="text-2xl font-bold tracking-tight">
            Pit<span className="text-primary">Stop</span>
          </p>
          {tagline && (
            <p className="text-xs text-muted-foreground">
              Tu auto, siempre en control
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function RoundButton({
  onClick,
  href,
  label,
  children,
  className,
}: {
  onClick?: () => void;
  href?: string;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const cls = cn(
    "glass-strong flex size-11 shrink-0 items-center justify-center rounded-full text-primary transition active:scale-95",
    className,
  );
  if (href) {
    return (
      <Link href={href} aria-label={label} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cls}>
      {children}
    </button>
  );
}

export function CarSwitcher() {
  const { currentCar, cars, setCurrentCar } = useCar();
  if (!currentCar || cars.length < 2) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="glass-strong flex h-11 min-w-0 max-w-[9rem] items-center gap-1 rounded-full px-4 text-sm font-semibold active:scale-95"
        >
          <span className="truncate">{vehicleName(currentCar)}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {cars.map((car) => (
          <DropdownMenuItem
            key={car.id}
            onClick={() => setCurrentCar(car.id)}
            className={currentCar.id === car.id ? "bg-accent" : ""}
          >
            <div className="flex flex-col">
              <span className="font-medium">{vehicleName(car)}</span>
              <span className="text-xs text-muted-foreground">
                {[car.plate && formatPlate(car.plate), car.year].filter(Boolean).join(" · ")}
              </span>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Page header. Without `title` it shows the brand; with `onBack` it shows a
 * back button and a title block (used when a section/component is focused).
 */
export function AppHeader({
  title,
  subtitle,
  leading,
  onBack,
  showVehicleSwitcher = false,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  onBack?: () => void;
  showVehicleSwitcher?: boolean;
}) {
  // Fixed (not sticky): sticky follows the rubber-band overscroll at the top/bottom
  // edges, fixed stays pinned to the viewport. The spacer reserves its height plus the fade, so content starts clear of it.
  return (
    <>
      <div aria-hidden className="h-[var(--app-header-space)] shrink-0" />
      <header className="fixed inset-x-0 top-0 z-30 flex h-[calc(var(--app-header-inset)+var(--app-header-h))] items-center gap-3 px-4 pt-[var(--app-header-inset)] lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-5 lg:px-8">
        {/* Fades from the page background into transparent so content scrolling under it is cut softly. */}
        <div
          aria-hidden
          className="header-fade pointer-events-none absolute inset-x-0 top-0 -bottom-[var(--app-header-fade)] -z-10"
        />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {onBack && (
            <RoundButton onClick={onBack} label="Volver">
              <ChevronLeft className="size-6" />
            </RoundButton>
          )}
          {title ? (
            <>
              {leading}
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold leading-tight lg:text-2xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-sm text-muted-foreground">
                    {subtitle}
                  </p>
                )}
              </div>
            </>
          ) : (
            <Logo tagline={false} />
          )}
        </div>
        <HeaderNav className="hidden lg:block" />
        <div className="contents lg:flex lg:min-w-0 lg:items-center lg:justify-end lg:gap-5">
          {showVehicleSwitcher && <CarSwitcher />}
          <div className="hidden shrink-0 lg:block">
            <RegisterServiceButton variant="desktop" />
          </div>
        </div>
      </header>
    </>
  );
}
