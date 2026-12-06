/** Creates lightweight IDs for browser-only demo records. Supabase records use database IDs. */
export function createLocalId(prefix: string): string {
  const time = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, "0");
  return prefix + "-" + time + random;
}
