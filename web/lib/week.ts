// Weeks run Monday to Sunday in Pacific time, so "this week" matches the club's week.

const TZ = "America/Los_Angeles";

/** YYYY-MM-DD in Pacific time. */
export function pacificDay(date = new Date()): string {
  return date.toLocaleDateString("en-CA", { timeZone: TZ });
}

/** The Monday (YYYY-MM-DD, Pacific) of the week containing this date. */
export function weekStart(date = new Date()): string {
  const day = pacificDay(date);
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function inWeek(iso: string | undefined, start = weekStart()): boolean {
  return Boolean(iso) && weekStart(new Date(iso!)) === start;
}

/** "Dec 1" style label for a YYYY-MM-DD. */
export function shortDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}
