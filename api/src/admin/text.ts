import { randomBytes } from 'node:crypto';

/** "Sun*Inc Việt Nam" → "sun-inc-viet-nam" */
export function slugify(text: string, max = 24): string {
  return (
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, max)
      .replace(/-+$/g, '') || 'job'
  );
}

/** "momo" → "momo-k3f9" (the random part makes links hard to guess) */
export function makeRefCode(base: string): string {
  const random = randomBytes(4).readUInt32BE(0).toString(36).slice(0, 4).padStart(4, '0');
  return `${slugify(base)}-${random}`;
}

/** "linkedin.com/jobs/1" → "https://linkedin.com/jobs/1"; empty → null; plain words kept as-is. */
export function normalizeLink(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^(www\.)?[\w-]+(\.[\w-]+)+(\/|$|\?)/i.test(v)) return `https://${v}`;
  return v;
}

/** undefined = don't change; null or "" = clear; anything else = set. */
export function optional<T>(value: T | null | undefined): T | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || (typeof value === 'string' && value.trim() === '')) return null;
  return value;
}
