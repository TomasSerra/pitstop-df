import { format, addDays, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export interface FormattedTime {
  text: string;
  subtext: string;
}

/**
 * Formats remaining days into a human-readable format
 * - < 0: "Vencido"
 * - 0-30: "X días" with exact date
 * - 31-365: "X meses" with exact date
 * - > 365: "X años" with exact date
 */
export function formatRemainingTime(daysRemaining: number | null, nextServiceDate?: string | null): FormattedTime {
  if (daysRemaining === null) {
    return { text: "-", subtext: "" };
  }

  // Calculate the exact date for display
  const targetDate = nextServiceDate
    ? parseISO(nextServiceDate)
    : addDays(new Date(), daysRemaining);

  const formattedDate = format(targetDate, "d MMM yyyy", { locale: es });

  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    if (overdueDays <= 30) {
      return {
        text: "Vencido",
        subtext: `hace ${overdueDays} ${overdueDays === 1 ? 'día' : 'días'}`
      };
    } else if (overdueDays <= 365) {
      const months = Math.round(overdueDays / 30);
      return {
        text: "Vencido",
        subtext: `hace ${months} ${months === 1 ? 'mes' : 'meses'}`
      };
    } else {
      const years = Math.round(overdueDays / 365);
      return {
        text: "Vencido",
        subtext: `hace ${years} ${years === 1 ? 'año' : 'años'}`
      };
    }
  }

  if (daysRemaining === 0) {
    return { text: "Hoy", subtext: formattedDate };
  }

  if (daysRemaining === 1) {
    return { text: "Mañana", subtext: formattedDate };
  }

  if (daysRemaining <= 30) {
    return {
      text: `${daysRemaining} días`,
      subtext: formattedDate
    };
  }

  if (daysRemaining <= 365) {
    const months = Math.round(daysRemaining / 30);
    return {
      text: `${months} ${months === 1 ? 'mes' : 'meses'}`,
      subtext: formattedDate
    };
  }

  const years = Math.round(daysRemaining / 365);
  return {
    text: `${years} ${years === 1 ? 'año' : 'años'}`,
    subtext: formattedDate
  };
}

/**
 * Formats remaining km into a human-readable format
 */
export function formatRemainingKm(kmRemaining: number | null): FormattedTime {
  if (kmRemaining === null) {
    return { text: "-", subtext: "" };
  }

  if (kmRemaining <= 0) {
    return {
      text: "Vencido",
      subtext: `${Math.abs(kmRemaining).toLocaleString()} km de más`
    };
  }

  return {
    text: `${kmRemaining.toLocaleString()} km`,
    subtext: ""
  };
}
