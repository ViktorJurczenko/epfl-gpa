/**
 * Compares the codes in src/catalog/data/<year>/ with EPFL's public study plan
 * pages (edu.epfl.ch/studyplan), and lists every course to look at by hand.
 * It only reports: a code goes into a CSV file by hand, never from a guess.
 *
 *   node tooling/find-course-codes.mjs --year 2025-26 --cache <folder> [program ...]
 *
 * A program is named after its file, e.g. computer-science. EPFL only shows the
 * current study plan, so for an older year some differences are real changes:
 * the output says which year was read. Pages are kept in the cache folder, so a
 * second run downloads nothing.
 */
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

/**
 * A course as EPFL's page shows it.
 *
 * @typedef {{ name: string, code: string, credits: number }} EpflCourse
 */

/**
 * Lists the study plan pages of a program.
 *
 * @param {string} program the program, named after its file
 * @returns {string[]} the pages, as paths under STUDY_PLAN_URL
 */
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

/**
 * Reads a page from the cache folder, or downloads it there first.
 *
 * @param {string} page a path under STUDY_PLAN_URL
 * @returns {Promise<string>} the page's HTML
 * @throws when EPFL's site answers with an error
 */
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

/**
 * Finds the year in a page's heading, e.g. "Computer Science 2026-27".
 *
 * @param {string} html the page's HTML
 * @returns {string} the year, or "an unknown year"
 */
function readYear(html) {
  return /<h2[^>]*>[^<]*(\d{4}-\d{2})\s*<\/h2>/.exec(html)?.[1] ?? 'an unknown year';
}

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

/**
 * Turns a piece of HTML into the text a reader sees.
 *
 * @param {string} html the HTML, with tags and entities such as `&amp;`
 * @returns {string} the text on one line, without spaces around it
 */
function toText(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&(\w+);/g, (entity, name) => ENTITIES[name] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reads every course line of a page.
 *
 * @param {string} html the page's HTML
 * @returns {EpflCourse[]} the courses, with the code "no code" when EPFL shows none
 */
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

/**
 * Splits a name into lowercase words without accents, to compare it with another.
 *
 * @param {string} name a course name
 * @returns {string[]} its words, without punctuation
 */
function wordsOf(name) {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return plain.match(/[a-z0-9]+/g) ?? [];
}

/**
 * Tells whether two names differ only by spaces, accents, punctuation and
 * capitals: EPFL writes "physics : quanta".
 *
 * @param {string} a a course name
 * @param {string} b another course name
 * @returns {boolean} true when their words are the same, in the same order
 */
function isSameName(a, b) {
  return wordsOf(a).join(' ') === wordsOf(b).join(' ');
}

/**
 * Measures how many words two names have in common.
 *
 * @param {string} a a course name
 * @param {string} b another course name
 * @returns {number} the shared words over the words of the longer name, from 0 to 1
 */
function similarity(a, b) {
  const wordsA = new Set(wordsOf(a));
  const wordsB = new Set(wordsOf(b));
  const shared = [...wordsA].filter((word) => wordsB.has(word)).length;
  return shared / Math.max(wordsA.size, wordsB.size);
}

/**
 * Writes EPFL's courses on one line, for the report.
 *
 * @param {EpflCourse[]} courses the courses to show
 * @returns {string} the courses without repeats, or "nothing similar" when there are none
 */
function describe(courses) {
  const lines = courses.map(({ code, name, credits }) => `${code} "${name}" ${credits} cr.`);
  return [...new Set(lines)].join('; ') || 'nothing similar';
}

/**
 * Compares a course of the catalog with EPFL's, by name first and then by code.
 *
 * @param {Record<string, string>} course the course's line in the CSV file
 * @param {EpflCourse[]} epflCourses every course of the program's pages
 * @returns {{ status: string, matches: EpflCourse[] }} "OK" or the difference to
 * look at, with the courses it was compared with
 */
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

/**
 * Compares one program with EPFL's pages, and prints each course to look at.
 *
 * @param {string} folder the folder of the study year's CSV files
 * @param {string} program the program, named after its file
 * @returns {Promise<void>} once the program is printed
 * @throws when a page can't be downloaded, or when the CSV file is malformed
 */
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
