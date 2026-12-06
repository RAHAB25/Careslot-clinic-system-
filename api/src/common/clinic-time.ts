export function offsetToMinutes(offset: string): number {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(offset);
  if (!match) throw new Error(`Invalid UTC offset: ${offset}`);
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
}

// The calendar date (YYYY-MM-DD) an instant falls on at the clinic
export function localDateOf(instant: Date, offset: string): string {
  const shifted = new Date(instant.getTime() + offsetToMinutes(offset) * 60_000);
  return shifted.toISOString().slice(0, 10);
}

// Adds (or subtracts) whole days to a YYYY-MM-DD calendar date
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}