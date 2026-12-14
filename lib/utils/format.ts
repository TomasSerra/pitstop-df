const kmFormatter = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const moneyFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function formatNumber(n: number, decimals = 0): string {
  return decimals ? n.toLocaleString("es-AR", { maximumFractionDigits: decimals }) : kmFormatter.format(n);
}

export function formatKm(km: number): string {
  return `${kmFormatter.format(Math.round(km))} km`;
}

export function formatMoney(amount: number): string {
  return moneyFormatter.format(amount);
}

/** 0 → "hoy", 1 → "1 día", 45 → "2 meses", 400 → "1 año" */
export function formatDuration(days: number): string {
  const d = Math.abs(days);
  if (d === 0) return "hoy";
  if (d < 30) return `${d} ${d === 1 ? "día" : "días"}`;
  if (d < 365) {
    const months = Math.max(1, Math.round(d / 30));
    return `${months} ${months === 1 ? "mes" : "meses"}`;
  }
  const years = Math.round((d / 365) * 10) / 10;
  const label = Number.isInteger(years) ? String(years) : years.toLocaleString("es-AR");
  return `${label} ${years === 1 ? "año" : "años"}`;
}

/** "Hace 6 meses" / "Hoy" */
export function formatAgo(days: number | null): string | null {
  if (days === null) return null;
  if (days <= 0) return "Hoy";
  return `Hace ${formatDuration(days)}`;
}

/** Human summary of what's left until the next change. */
export function formatRemaining(kmRemaining: number | null, daysRemaining: number | null): string | null {
  const overdueKm = kmRemaining !== null && kmRemaining <= 0;
  const overdueDays = daysRemaining !== null && daysRemaining < 0;
  if (overdueKm || overdueDays) {
    const parts: string[] = [];
    if (overdueKm) parts.push(`${formatKm(Math.abs(kmRemaining!))} de más`);
    if (overdueDays) parts.push(`hace ${formatDuration(daysRemaining!)}`);
    return `Vencido · ${parts.join(" · ")}`;
  }
  const parts: string[] = [];
  if (kmRemaining !== null) parts.push(`en ${formatKm(kmRemaining)}`);
  if (daysRemaining !== null) parts.push(daysRemaining === 0 ? "hoy" : `en ${formatDuration(daysRemaining)}`);
  if (!parts.length) return null;
  return parts.join(" o ");
}

/** "Vence en 3 meses" / "Vence hoy" / "Venció hace 2 días" / null when it doesn't expire. */
export function formatExpiry(daysRemaining: number | null): string | null {
  if (daysRemaining === null) return null;
  if (daysRemaining === 0) return "Vence hoy";
  if (daysRemaining === 1) return "Vence mañana";
  if (daysRemaining > 0) return `Vence en ${formatDuration(daysRemaining)}`;
  return `Venció hace ${formatDuration(daysRemaining)}`;
}
