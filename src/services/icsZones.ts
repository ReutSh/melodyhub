/**
 * VTIMEZONE definitions for the .ics export, from @touch4it/ical-timezones' zone files. That
 * package reads them from disk (Node only), so the files are bundled here instead, and this module
 * is loaded only when someone exports (about 10 KB gzipped).
 */
const ROOT = '/node_modules/@touch4it/ical-timezones/zones/';
const files = import.meta.glob<string>('/node_modules/@touch4it/ical-timezones/zones/**/*.ics', {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** The zone's VTIMEZONE block, or null when there's no definition for it (a legacy alias). */
export function vtimezone(zone: string): string | null {
  const ics = files[`${ROOT}${zone}.ics`];
  if (!ics) return null;
  return ics.slice(ics.indexOf('BEGIN:VTIMEZONE'), ics.indexOf('END:VCALENDAR'));
}
