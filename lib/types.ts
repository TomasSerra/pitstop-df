export interface Car {
  id: string;
  user_id: string;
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
  car_id: string;
  name: string;
  created_at: string;
}

export interface MaintenanceItem {
  id: string;
  collection_id: string;
  title: string;
  type: string | null;
  brand: string | null;
  is_completed: boolean;
  created_at: string;
}

export interface MaintenanceRecord {
  id: string;
  car_id: string;
  maintenance_type: string;
  service_date: string;
  km_at_service: number;
  next_service_km: number | null;
  next_service_date: string | null;
  interval_km: number | null;
  interval_days: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreference {
  user_id: string;
  current_car_id: string | null;
  created_at: string;
  updated_at: string;
}

export type MaintenanceStatus = "overdue" | "due-soon" | "ok";

export interface UpcomingMaintenance extends MaintenanceRecord {
  status: MaintenanceStatus;
  km_remaining: number | null;
  days_remaining: number | null;
}
