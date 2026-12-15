"use client";

import { AppHeader } from "@/components/app-header";
import { WishlistTabContent } from "@/components/wishlist-tab-content";
import { useCar } from "@/lib/hooks/use-car";
import { vehicleName } from "@/lib/vehicle-types";

export default function WishlistPage() {
  const { currentCar, isLoading } = useCar();

  return (
    <div className="pb-safe-nav">
      <AppHeader
        showVehicleSwitcher
        title="Wishlist"
        subtitle={currentCar ? `Para ${vehicleName(currentCar)}` : undefined}
      />
      <div className="mx-auto w-full max-w-3xl px-4 lg:px-8">
        {isLoading ? (
          <div className="glass h-40 animate-pulse rounded-[28px]" />
        ) : currentCar ? (
          <WishlistTabContent carId={currentCar.id} />
        ) : (
          <p className="glass rounded-[24px] p-6 text-center text-muted-foreground">Agregá un vehículo para usar la wishlist.</p>
        )}
      </div>
    </div>
  );
}
