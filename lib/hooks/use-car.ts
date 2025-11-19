"use client";

import { createClient } from "@/lib/supabase/client";
import { Car } from "@/lib/types";
import { useEffect, useState } from "react";

export function useCar() {
  const [currentCar, setCurrentCarState] = useState<Car | null>(null);
  const [cars, setCars] = useState<Car[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadCars();
  }, []);

  const loadCars = async () => {
    const supabase = createClient();
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch all user's cars
      const { data: carsData, error: carsError } = await supabase
        .from("cars")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (carsError) throw carsError;

      setCars(carsData || []);

      // Fetch user preference for current car
      const { data: prefData, error: prefError } = await supabase
        .from("user_preferences")
        .select("current_car_id")
        .eq("user_id", user.id)
        .single();

      if (!prefError && prefData?.current_car_id) {
        const selectedCar = carsData?.find(
          (car) => car.id === prefData.current_car_id
        );
        if (selectedCar) {
          setCurrentCarState(selectedCar);
        } else if (carsData && carsData.length > 0) {
          setCurrentCarState(carsData[0]);
        }
      } else if (carsData && carsData.length > 0) {
        setCurrentCarState(carsData[0]);
      }
    } catch (error) {
      console.error("[v0] Error loading cars:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const setCurrentCar = async (carId: string) => {
    const supabase = createClient();
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const selectedCar = cars.find((car) => car.id === carId);
      if (!selectedCar) return;

      // Update user preference
      await supabase
        .from("user_preferences")
        .upsert({
          user_id: user.id,
          current_car_id: carId,
          updated_at: new Date().toISOString(),
        });

      setCurrentCarState(selectedCar);
    } catch (error) {
      console.error("[v0] Error setting current car:", error);
    }
  };

  const refreshCars = () => {
    loadCars();
  };

  return {
    currentCar,
    cars,
    isLoading,
    setCurrentCar,
    refreshCars,
  };
}
