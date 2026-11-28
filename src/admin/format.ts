/** "2026-11-28T00:00:00.000Z" → "28/11/2026" (day first, like the old sheet) */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getUTCFullYear()}`;
}

/** "28/11/2026 10:02" in local time */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** ISO → "2026-11-28" for <input type="date"> */
export function toDateInput(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

export function todayInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** CSS class for a result badge */
export function resultTone(result: string): string {
  const r = result.toLowerCase();
  if (r === 'passed') return 'tone-good';
  if (r === 'failed') return 'tone-bad';
  if (r === 'interview') return 'tone-hot';
  return 'tone-wait';
}

/** The tagged portfolio link for an application */
export function taggedLink(refCode: string | null): string | null {
  return refCode ? `${location.origin}/?ref=${encodeURIComponent(refCode)}` : null;
}

const CLOSED_RESULTS = ['failed', 'passed'];
const CLOSED_STAGES = ['accept offer', 'reject offer'];

/** Days since the last update (whole days). */
export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

/** Open application with no update for `days` days → needs a follow-up. Same rule as the API. */
export function isStale(app: { result: string; stage: string; updatedAt: string }, days: number): boolean {
  return (
    !CLOSED_RESULTS.includes(app.result.toLowerCase()) &&
    !CLOSED_STAGES.includes(app.stage.toLowerCase()) &&
    daysSince(app.updatedAt) >= days
  );
}
