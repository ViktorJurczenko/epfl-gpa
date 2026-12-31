// Compares the codes in src/catalog/data/<year>/ with EPFL's public study plan
// pages (edu.epfl.ch/studyplan), and lists every course to look at by hand.
// It only reports: a code goes into a CSV file by hand, never from a guess.
//
//   node tooling/find-course-codes.mjs --year 2025-26 --cache <folder> [program ...]
//
// A program is named after its file, e.g. computer-science. EPFL only shows the
// current study plan, so for an older year some differences are real changes:
// the output says which year was read. Pages are kept in the cache folder, so a
// second run downloads nothing.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { parseCsv } from '../src/lib/csv.ts';

// One request at a time, with this pause after each: these are public servers.
const PAUSE_MS = 3000;
const USER_AGENT = 'Mozilla/5.0 (compatible; course-catalog-script/1.0)';
const STUDY_PLAN_URL = 'https://edu.epfl.ch/studyplan/en';

// The two chemistry programs share their first year, and one bachelor-cycle
// page lists the courses they have in common.
const SHARED_CHEMISTRY_PAGE = 'chemistry-and-chemical-engineering';
const CHEMISTRY_PROGRAMS = ['chemistry', 'chemical-engineering'];

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    year: { type: 'string' },
    cache: { type: 'string' },
  },
});

function pagesOf(program) {
  if (CHEMISTRY_PROGRAMS.includes(program)) {
    return [
      `propedeutics/${SHARED_CHEMISTRY_PAGE}`,
      `bachelor/${SHARED_CHEMISTRY_PAGE}`,
      `bachelor/${program}`,
    ];
  }
  return [`propedeutics/${program}`, `bachelor/${program}`];
}

/** The page's HTML, from the cache when it is there. */
async function readPage(page) {
  const cacheFile = join(options.cache, `${page.replace('/', '-')}.html`);
  if (existsSync(cacheFile)) return readFileSync(cacheFile, 'utf8');

  const url = `${STUDY_PLAN_URL}/${page}/`;
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  // Also stops at "too many requests", rather than insisting.
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const html = await response.text();
  writeFileSync(cacheFile, html);
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  return html;
}

/** The year in the page's heading, e.g. "Computer Science 2026-27". */
function readYear(html) {
  return /<h2[^>]*>[^<]*(\d{4}-\d{2})\s*<\/h2>/.exec(html)?.[1] ?? 'an unknown year';
}

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

function toText(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&(\w+);/g, (entity, name) => ENTITIES[name] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every course line of a page: its name, code and credits, as shown there. */
function readCourses(html) {
  return html
    .split('<div class="cours-name">')
    .slice(1)
    .map((line) => ({
      // The link holds the name. A remark for the students may follow it.
      name: toText(/<a [^>]*>(.*?)<\/a>/s.exec(line)?.[1] ?? ''),
      // "CS-250 / Section IN", or only "/ Section SHS" for a choice of courses.
      code: toText(/class="cours-info">(.*?)\/ Section/s.exec(line)?.[1] ?? '') || 'no code',
      credits: Number(toText(/class="credit-time">(.*?)<\/div>/s.exec(line)?.[1] ?? '')),
    }));
}

/** Lowercase words without accents. */
function wordsOf(name) {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return plain.match(/[a-z0-9]+/g) ?? [];
}

/** The same name but for spaces, punctuation and capitals: EPFL writes "physics : quanta". */
function isSameName(a, b) {
  return wordsOf(a).join(' ') === wordsOf(b).join(' ');
}

/** Share of the words two names have in common, from 0 to 1. */
function similarity(a, b) {
  const wordsA = new Set(wordsOf(a));
  const wordsB = new Set(wordsOf(b));
  const shared = [...wordsA].filter((word) => wordsB.has(word)).length;
  return shared / Math.max(wordsA.size, wordsB.size);
}

function describe(courses) {
  const lines = courses.map(({ code, name, credits }) => `${code} "${name}" ${credits} cr.`);
  return [...new Set(lines)].join('; ') || 'nothing similar';
}

/** What to say about one catalog course. */
function compare(course, epflCourses) {
  const sameName = epflCourses.filter(({ name }) => isSameName(name, course.name));
  const matches = sameName.filter(({ credits }) => credits === Number(course.credits));
  const codes = new Set(matches.map(({ code }) => code));
  if (codes.has(course.code))
    return { status: codes.size === 1 ? 'OK' : 'ONE OF SEVERAL', matches };
  if (codes.size > 0) return { status: 'OTHER CODE', matches };
  if (sameName.length > 0) return { status: 'OTHER CREDITS', matches: sameName };

  const sameCode = epflCourses.filter(({ code }) => code === course.code);
  if (sameCode.length > 0) return { status: 'OTHER NAME', matches: sameCode };
  const similar = epflCourses.filter(({ name }) => similarity(name, course.name) >= 0.5);
  return { status: 'NOT FOUND', matches: similar };
}

async function checkProgram(folder, program) {
  const epflCourses = [];
  const years = new Set();
  for (const page of pagesOf(program)) {
    const html = await readPage(page);
    epflCourses.push(...readCourses(html));
    years.add(readYear(html));
  }

  const { records } = parseCsv(readFileSync(join(folder, `${program}.csv`), 'utf8'));
  for (const { values } of records) {
    const { status, matches } = compare(values, epflCourses);
    if (status === 'OK') continue;
    const course = `${values.code} "${values.name}" ${values.credits} cr.`;
    console.log([program, status, course, describe(matches)].join('\t'));
  }
  console.log(
    `${program}: ${records.length} courses compared with EPFL's ${[...years].join(', ')}`,
  );
}

if (!options.year || !options.cache) {
  throw new Error('Usage: --year <YYYY-YY> --cache <folder> [program ...]');
}
mkdirSync(options.cache, { recursive: true });
const folder = join(import.meta.dirname, '../src/catalog/data', options.year);
const everyProgram = readdirSync(folder)
  .filter((file) => file.endsWith('.csv') && file !== 'requirements.csv')
  .map((file) => file.replace('.csv', ''));
for (const program of positionals.length > 0 ? positionals : everyProgram) {
  await checkProgram(folder, program);
}
