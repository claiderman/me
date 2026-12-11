/**
 * Year from a CV date (`2024-03-11`).
 *
 * Date-only strings are parsed as UTC, so `new Date("2019-01-01").getFullYear()`
 * returns 2018 in Colombia (UTC-5). Read the year off the string instead.
 */
export function yearOf(value?: string | number | null): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") return value;

  const match = /^(\d{4})/.exec(value.trim());
  if (match) return Number(match[1]);

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.getUTCFullYear();
}
