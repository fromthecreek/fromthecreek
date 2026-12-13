/** Normalize DB date/timestamp values to YYYY-MM-DD for display. */
export function dateOnly(value: string | Date | null | undefined): string {
  if (!value) return "";
  const s = typeof value === "string" ? value : value.toISOString();
  return s.slice(0, 10);
}

/** Short month-day for charts/lists, e.g. 03-15 */
export function shortDate(value: string | Date | null | undefined): string {
  const d = dateOnly(value);
  return d ? d.slice(5) : "";
}
