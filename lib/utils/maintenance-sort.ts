import { MaintenanceRecord } from "@/lib/types";

export type SortOption =
  | "upcoming"
  | "last_km"
  | "next_km"
  | "last_date"
  | "next_date";

export type SortDirection = "asc" | "desc";

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "upcoming", label: "Más próximos" },
  { value: "last_km", label: "KMs (último)" },
  { value: "next_km", label: "KMs (próximo)" },
  { value: "last_date", label: "Fecha (último)" },
  { value: "next_date", label: "Fecha (próxima)" },
];

/**
 * Check if a sort option supports direction toggle
 */
export function supportsDirection(sortBy: SortOption): boolean {
  return sortBy !== "upcoming";
}

/**
 * Calculate urgency score for a maintenance record.
 * Lower score = more urgent (should appear first).
 * Returns Infinity for records without next service info.
 */
function calculateUrgencyScore(
  record: MaintenanceRecord,
  currentKm: number
): number {
  const scores: number[] = [];

  // Calculate km-based urgency (remaining km)
  if (record.next_service_km !== null) {
    const kmRemaining = record.next_service_km - currentKm;
    scores.push(kmRemaining);
  }

  // Calculate date-based urgency (remaining days)
  if (record.next_service_date) {
    const nextDate = new Date(record.next_service_date);
    const today = new Date();
    const daysRemaining = Math.ceil(
      (nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    // Normalize days to be comparable with km (rough approximation)
    // Assuming ~500km per day average driving
    scores.push(daysRemaining * 500);
  }

  // Return the minimum score (most urgent factor)
  return scores.length > 0 ? Math.min(...scores) : Infinity;
}

/**
 * Sort maintenance records based on the selected sort option and direction.
 */
export function sortMaintenanceRecords(
  records: MaintenanceRecord[],
  sortBy: SortOption,
  currentKm: number,
  direction: SortDirection = "asc"
): MaintenanceRecord[] {
  const sorted = [...records];
  const multiplier = direction === "asc" ? 1 : -1;

  switch (sortBy) {
    case "upcoming":
      // Sort by urgency (most urgent first) - direction doesn't apply
      return sorted.sort((a, b) => {
        const scoreA = calculateUrgencyScore(a, currentKm);
        const scoreB = calculateUrgencyScore(b, currentKm);
        return scoreA - scoreB;
      });

    case "last_km":
      // Sort by km_at_service
      return sorted.sort((a, b) => {
        const kmA = a.km_at_service ?? -Infinity;
        const kmB = b.km_at_service ?? -Infinity;
        return (kmA - kmB) * multiplier;
      });

    case "next_km":
      // Sort by next_service_km
      return sorted.sort((a, b) => {
        const kmA = a.next_service_km ?? Infinity;
        const kmB = b.next_service_km ?? Infinity;
        return (kmA - kmB) * multiplier;
      });

    case "last_date":
      // Sort by service_date
      return sorted.sort((a, b) => {
        const dateA = a.service_date
          ? new Date(a.service_date).getTime()
          : -Infinity;
        const dateB = b.service_date
          ? new Date(b.service_date).getTime()
          : -Infinity;
        return (dateA - dateB) * multiplier;
      });

    case "next_date":
      // Sort by next_service_date
      return sorted.sort((a, b) => {
        const dateA = a.next_service_date
          ? new Date(a.next_service_date).getTime()
          : Infinity;
        const dateB = b.next_service_date
          ? new Date(b.next_service_date).getTime()
          : Infinity;
        return (dateA - dateB) * multiplier;
      });

    default:
      return sorted;
  }
}
