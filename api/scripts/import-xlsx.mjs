// Imports Jobs_Applying_Status.xlsx into the database (lists, black list, applications).
//
// Run (file mounted read-only into the container):
//   docker compose run --rm -v "D:\Stored\CVForApplyingJob\Jobs_Applying_Status.xlsx:/data/jobs.xlsx:ro" dev npm run import:xlsx -- /data/jobs.xlsx
// Options:
//   --dry-run   only print what would be imported
//   --reset     delete all existing applications first
//   --no-swap   don't swap day/month of Excel dates (see parseDate)
//
// Sheet layout: lists in B3:F9 (B = black list, D = levels, E = stages, F = results),
// header on row 13, data from row 14: Level | Job | Link | Source | Company | Current Stage | Result | Updated Date
import { PrismaClient } from '@prisma/client';
import ExcelJS from 'exceljs';
import { randomBytes } from 'node:crypto';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const DRY = args.includes('--dry-run');
const RESET = args.includes('--reset');
const SWAP = !args.includes('--no-swap');
if (!file) {
  console.error('Usage: npm run import:xlsx -- <file.xlsx> [--dry-run] [--reset] [--no-swap]');
  process.exit(1);
}

// ---------- helpers ----------

function raw(cell) {
  const v = cell.value;
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if ('hyperlink' in v) return { text: String(v.text ?? ''), hyperlink: v.hyperlink };
    if ('richText' in v) return v.richText.map((t) => t.text).join('');
    if ('result' in v) return v.result ?? null;
    if ('text' in v) return String(v.text);
  }
  return v;
}

function text(cell) {
  const v = raw(cell);
  if (v === null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return v.text.trim() || null;
  const s = String(v).replace(/\u00a0/g, ' ').trim();
  return s || null;
}

/**
 * Dates were typed day-first (dd/mm/yyyy).
 * - Typed text that Excel couldn't read as a date (e.g. "20/10/2025") stays text → parse day-first.
 * - Ones Excel DID read were read month-first (US), so day and month are swapped → swap back.
 *   e.g. typed 12/10/2025 (12 Oct) → stored 2025-12-10 → fixed to 2025-10-12.
 */
function parseDate(cell) {
  const v = raw(cell);
  if (v instanceof Date) {
    const y = v.getUTCFullYear();
    const m = v.getUTCMonth() + 1;
    const d = v.getUTCDate();
    return SWAP && d <= 12 ? new Date(Date.UTC(y, d - 1, m)) : new Date(Date.UTC(y, m - 1, d));
  }
  const s = text(cell);
  const match = s?.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (match) return new Date(Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1])));
  return null;
}

function link(cell) {
  const v = raw(cell);
  const value = (v && typeof v === 'object' && !(v instanceof Date) ? v.hyperlink : text(cell))?.trim();
  if (!value) return { link: null, note: null };
  if (/^https?:\/\//i.test(value)) return { link: value, note: null };
  if (/^(www\.)?[\w-]+(\.[\w-]+)+(\/|$|\?)/i.test(value)) return { link: `https://${value}`, note: null };
  return { link: null, note: `Link column said: ${value}` }; // e.g. "Zalo", "Facebook"
}

function slugify(s, max = 24) {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, max)
      .replace(/-+$/g, '') || 'job'
  );
}

const usedRefs = new Set();
async function refCode(prisma, base) {
  for (;;) {
    const code = `${slugify(base)}-${randomBytes(4).readUInt32BE(0).toString(36).slice(0, 4).padStart(4, '0')}`;
    if (usedRefs.has(code)) continue;
    if (!DRY && (await prisma.application.findUnique({ where: { refCode: code } }))) continue;
    usedRefs.add(code);
    return code;
  }
}

/** Keeps one spelling per value, case-insensitive ("Itviec" = "ITviec"). */
function canonical(map, value) {
  if (!value) return null;
  const key = value.toLowerCase();
  if (!map.has(key)) map.set(key, value);
  return map.get(key);
}

const fmt = (d) => (d ? d.toISOString().slice(0, 10) : '—');

// ---------- read the sheet ----------

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];

const column = (letter, from, to) => {
  const out = [];
  for (let r = from; r <= to; r++) {
    const v = text(ws.getCell(`${letter}${r}`));
    if (!v) break;
    out.push(v);
  }
  return out;
};

const blacklist = column('B', 3, 12);
const levels = column('D', 3, 12);
const stages = column('E', 3, 12);
const results = column('F', 3, 12);

const stageMap = new Map();
const resultMap = new Map();
const levelMap = new Map();
const sourceMap = new Map();
stages.forEach((v) => canonical(stageMap, v));
results.forEach((v) => canonical(resultMap, v));
levels.forEach((v) => canonical(levelMap, v));

const rows = [];
for (let r = 14; r <= ws.rowCount; r++) {
  const jobTitle = text(ws.getCell(`B${r}`));
  if (!jobTitle) continue;
  const { link: url, note } = link(ws.getCell(`C${r}`));
  rows.push({
    row: r,
    level: canonical(levelMap, text(ws.getCell(`A${r}`))),
    jobTitle,
    link: url,
    note,
    source: canonical(sourceMap, text(ws.getCell(`D${r}`))),
    company: text(ws.getCell(`E${r}`)),
    stage: canonical(stageMap, text(ws.getCell(`F${r}`)) ?? 'Applied CV'),
    result: canonical(resultMap, text(ws.getCell(`G${r}`)) ?? 'Waiting'),
    date: parseDate(ws.getCell(`H${r}`)),
  });
}

console.log(`Lists: ${levels.length} levels, ${stages.length} stages, ${results.length} results, ${sourceMap.size} sources`);
console.log(`Black list: ${blacklist.join(', ') || '(none)'}`);
console.log(`Applications found: ${rows.length}\n`);
for (const a of rows) {
  console.log(
    `  row ${String(a.row).padStart(2)} | ${fmt(a.date)} | ${(a.company ?? '(no company)').padEnd(22).slice(0, 22)} | ${a.stage.padEnd(12)} | ${a.result.padEnd(8)} | ${a.jobTitle.slice(0, 50)}`,
  );
}

if (DRY) {
  console.log('\nDry run: nothing written.');
  process.exit(0);
}

// ---------- write ----------

const prisma = new PrismaClient();
try {
  const order = (list) => list.map((value, i) => ({ value, sortOrder: i }));
  const lookupRows = [
    ...order([...levelMap.values()]).map((x) => ({ kind: 'LEVEL', ...x })),
    ...order([...stageMap.values()]).map((x) => ({ kind: 'STAGE', ...x })),
    ...order([...resultMap.values()]).map((x) => ({ kind: 'RESULT', ...x })),
    ...order([...sourceMap.values()]).map((x) => ({ kind: 'SOURCE', ...x })),
  ];
  const lookups = await prisma.lookup.createMany({ data: lookupRows, skipDuplicates: true });

  const companyCache = new Map();
  async function company(name, isBlacklisted = false) {
    const key = name.trim().toLowerCase();
    if (companyCache.has(key)) return companyCache.get(key);
    let c = await prisma.company.findFirst({ where: { name: { equals: name.trim(), mode: 'insensitive' } } });
    if (!c) c = await prisma.company.create({ data: { name: name.trim(), isBlacklisted } });
    else if (isBlacklisted && !c.isBlacklisted)
      c = await prisma.company.update({ where: { id: c.id }, data: { isBlacklisted: true } });
    companyCache.set(key, c);
    return c;
  }
  for (const name of blacklist) await company(name, true);

  if (RESET) {
    const deleted = await prisma.application.deleteMany();
    console.log(`\nDeleted ${deleted.count} existing applications (--reset).`);
  }

  let created = 0;
  let skipped = 0;
  for (const a of rows) {
    const c = a.company ? await company(a.company) : null;
    // same job + company + date = same application (two "Fullstack Engineer" rows without a company are different)
    const exists = await prisma.application.findFirst({
      where: { jobTitle: a.jobTitle, companyId: c?.id ?? null, appliedAt: a.date },
    });
    if (exists) {
      skipped++;
      continue;
    }
    const when = a.date ?? new Date();
    await prisma.application.create({
      data: {
        companyId: c?.id ?? null,
        jobTitle: a.jobTitle,
        link: a.link,
        source: a.source,
        level: a.level,
        stage: a.stage,
        result: a.result,
        appliedAt: a.date, // the sheet only has "Updated Date"; best guess
        note: a.note,
        refCode: await refCode(prisma, c?.name ?? a.jobTitle),
        createdAt: when,
        updatedAt: when,
        events: { create: { stage: a.stage, result: a.result, at: when, note: 'Imported from Excel' } },
      },
    });
    created++;
  }

  console.log(`\nDone: ${lookups.count} list values added, ${created} applications imported, ${skipped} skipped (already there).`);
} finally {
  await prisma.$disconnect();
}
