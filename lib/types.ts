export interface Car {
  id: string;
  name: string;
  brand: string;
  model: string;
  year: number;
  current_km: number;
  created_at: string;
  updated_at: string;
}

export interface Collection {
  id: string;
  name: string;
  created_at: string;
}

export interface SectionProperty {
  key: string;
  value: string;
}

export interface MaintenanceItem {
  id: string;
  title: string;
  properties: SectionProperty[];
  created_at: string;
}

export interface MaintenanceRecord {
  id: string;
  maintenance_type: string;
  service_date: string | null;
  km_at_service: number | null;
  next_service_km: number | null;
  next_service_date: string | null;
  interval_km: number | null;
  interval_days: number | null;
  notes: string | null;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreference {
  user_id: string;
  current_car_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  critical_km: number;
  critical_days: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  critical_km: 5000,
  critical_days: 60,
};

export type MaintenanceStatus = "overdue" | "critical" | "ok";

export interface UpcomingMaintenance extends MaintenanceRecord {
  status: MaintenanceStatus;
  km_remaining: number | null;
  days_remaining: number | null;
}

// Wishlist types
export interface WishlistSection {
  id: string;
  name: string;
  created_at: string;
}

export interface WishlistProduct {
  id: string;
  title: string;
  description: string | null;
  link: string | null;
  price: number | null;
  created_at: string;
}
