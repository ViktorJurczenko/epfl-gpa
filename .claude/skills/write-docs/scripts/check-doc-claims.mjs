// Checks the backticked paths and code names, and the relative links, of Markdown docs against
// the repo. Run from the project root:
//
//   node .claude/skills/write-docs/scripts/check-doc-claims.mjs [--strict] <doc.md> [...]
//
// - Backticked paths with a "/" must exist relative to the project root (the repo's docs write
//   paths from the root, wherever the doc sits). Gitignored ones (dist/, coverage/) are listed as
//   "generated, not checked".
// - Short names ("App.tsx", "migrations/") must exist somewhere in the repo. --strict also lists
//   them, for docs where every path should be written in full.
// - Code names (`computeCycleCredits`, `user_id`, `auth.uid()`) must appear in a git-tracked
//   source file: TypeScript, SQL, CSS, HTML and config (SOURCE_EXTS). .claude/ is left out, so
//   the skills' own examples don't count as source.
// - Tokens that aren't names are skipped: anything with a space or an operator (commands,
//   formulas, SQL), quoted literals ('BA1'), commit hashes, dotfiles, template placeholders such
//   as docs/<topic>.md, and URLs.
// - Relative Markdown links, [label](../src/domain/gradeMath.ts#L10-L20), must point to an existing
//   file, resolved from the doc's own folder. A #Lx or #Lx-Ly anchor must be a line range inside
//   that file. Any other anchor on a Markdown file (#changing-the-schema), and in-page anchors,
//   must match one of its headings, slugged as GitHub does. URLs are not checked.
// - Fenced code blocks are skipped: examples are checked by running them.
//
// Exits with 1 if any path, name, link or anchor is missing.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const FILE_EXTS = [
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.sql',
  '.css',
  '.html',
  '.toml',
  '.yml',
  '.yaml',
  '.txt',
  '.svg',
  '.png',
  '.ico',
];
// Files whose text is searched for code names.
const SOURCE_EXTS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.sql',
  '.css',
  '.html',
  '.json',
  '.toml',
  '.yml',
  '.yaml',
]);
// Too large to search and holds no names a doc would cite.
const SOURCE_SKIP = new Set(['package-lock.json']);
const EXCLUDED_DIRS = new Set(['.git', 'node_modules', 'dist', 'coverage', '.claude']);
const FORMULA_CHARS = /[\s=^·−√×+*<>]/;
// Supabase MCP tools that CLAUDE.md and the docs name: real names, but not in the source.
const MCP_TOOLS = new Set([
  'apply_migration',
  'execute_sql',
  'generate_typescript_types',
  'get_advisors',
  'list_migrations',
  'list_tables',
]);
// A Markdown link or image, [label](target): the target is group 1.
const LINK = /\[[^\]\n]*\]\(([^)\s]+)\)/g;
const FENCED_BLOCK = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm;
const INLINE_CODE = /`[^`\n]+`/g;

function git(args) {
  try {
    return execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    // Not a repo, git not installed, or (for check-ignore) the path is not ignored.
    return null;
  }
}

function extOf(path) {
  const name = path.split('/').pop();
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot) : '';
}

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

/** Tracked files as root-relative paths with "/", or every file outside EXCLUDED_DIRS without git. */
function repoFiles() {
  const listed = git(['ls-files', '-z']);
  return listed === null ? walk('') : listed.split('\0').filter(Boolean);
}

function isIgnored(path) {
  return git(['check-ignore', '-q', path]) !== null;
}

/** GitHub's anchor for each heading of a Markdown text, numbered like GitHub for duplicates. */
function headingAnchors(markdown) {
  const anchors = new Set();
  const seen = new Map();
  for (const line of markdown.replace(FENCED_BLOCK, '').split('\n')) {
    const heading = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const slug = heading[1]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // a link counts by its label
      // Code and bold marks aren't rendered. Underscores are kept: GitHub keeps them (user_id).
      .replace(/[`*]/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
      .replace(/\s/g, '-');
    const count = seen.get(slug) ?? 0;
    anchors.add(count === 0 ? slug : `${slug}-${count}`);
    seen.set(slug, count + 1);
  }
  return anchors;
}

/**
 * Relative link targets in `text` that are broken.
 *
 * @param docPath path of the doc, from which targets resolve.
 * @param text the doc's text with fenced blocks already removed.
 * @returns each target whose file doesn't exist, whose #Lx / #Lx-Ly anchor is not a line range
 *   inside the file, or whose heading anchor matches no heading of the Markdown file.
 */
function checkLinks(docPath, text) {
  const broken = [];
  // A link inside inline code is literal text, quoted as an example.
  for (const [, target] of text.replace(INLINE_CODE, '').matchAll(LINK)) {
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(target)) continue; // https:, mailto:
    const hash = target.indexOf('#');
    const pathPart = hash === -1 ? target : target.slice(0, hash);
    const anchor = hash === -1 ? '' : target.slice(hash + 1);
    const file = pathPart
      ? resolve(dirname(docPath), decodeURIComponent(pathPart))
      : resolve(docPath);
    if (!existsSync(file)) {
      broken.push(target);
      continue;
    }
    if (!anchor || statSync(file).isDirectory()) continue;
    const content = readFileSync(file, 'utf8');
    const lines = /^L(\d+)(?:-L(\d+))?$/.exec(anchor);
    if (lines) {
      const first = Number(lines[1]);
      const last = Number(lines[2] ?? lines[1]);
      if (!(first >= 1 && first <= last && last <= content.split('\n').length)) broken.push(target);
    } else if (file.endsWith('.md') && !headingAnchors(content).has(decodeURIComponent(anchor))) {
      broken.push(target);
    }
  }
  return broken;
}

function check(docPath, files, source, strict) {
  const names = new Set(files.flatMap((p) => p.split('/')));
  // Top-level folders holding tracked files. Any other folder holds only generated files.
  const trackedTops = new Set(files.filter((p) => p.includes('/')).map((p) => p.split('/')[0]));
  const generated = (path) => !trackedTops.has(path.split('/')[0]) || isIgnored(path);

  const text = readFileSync(docPath, 'utf8').replace(FENCED_BLOCK, '');
  const found = {
    'missing path': [],
    'not in the source': [],
    'broken link': checkLinks(docPath, text),
    'generated, not checked': [],
    'short name, give the full path': [],
  };
  const tokens = new Set([...text.matchAll(INLINE_CODE)].map((m) => m[0].slice(1, -1).trim()));
  for (const token of [...tokens].sort()) {
    if (!token || FORMULA_CHARS.test(token) || token.includes('..')) continue;
    if (/^[0-9a-f]{7,40}$/.test(token)) continue; // a commit hash
    const base = token.split('#')[0];
    if (/^[.[@'"$-]/.test(base)) continue; // a dotfile, link syntax, an email, a literal, a flag
    if (/<[^<>]+>/.test(base)) continue; // a template placeholder
    if (/^[a-z]+:\/\//i.test(base)) continue; // a URL
    if (FILE_EXTS.includes(extOf(base)) || base.endsWith('/')) {
      const stripped = base.replace(/\/+$/, '');
      if (stripped.includes('/')) {
        if (!existsSync(join(ROOT, stripped))) {
          found[generated(stripped) ? 'generated, not checked' : 'missing path'].push(base);
        }
      } else if (!names.has(stripped) && !existsSync(join(ROOT, stripped))) {
        found[isIgnored(stripped) ? 'generated, not checked' : 'missing path'].push(base);
      } else if (strict) {
        found['short name, give the full path'].push(base);
      }
      continue;
    }
    if (base.includes('/')) continue; // a ratio or a route, not a name
    // A code name: the last dotted part, without call parentheses, must be in the source.
    const name = base.replace(/\(.*/s, '').split('.').pop();
    // A prefix such as VITE_ names a family of variables, not one name.
    if (MCP_TOOLS.has(name) || name.endsWith('_')) continue;
    // SQL ignores case, so an uppercase keyword (TRUNCATE) may be lowercase in a migration.
    const flags = name === name.toUpperCase() ? 'i' : '';
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !new RegExp(`\\b${name}\\b`, flags).test(source)) {
      found['not in the source'].push(token);
    }
  }
  return found;
}

function main(argv) {
  const strict = argv.includes('--strict');
  const docs = argv.filter((a) => a !== '--strict');
  if (docs.length === 0) {
    console.log(
      'Usage: node .claude/skills/write-docs/scripts/check-doc-claims.mjs [--strict] <doc.md> [...]',
    );
    return 2;
  }
  const files = repoFiles();
  const source = files
    .filter((p) => SOURCE_EXTS.has(extOf(p)) && !SOURCE_SKIP.has(p.split('/').pop()))
    .filter((p) => !p.split('/').some((part) => EXCLUDED_DIRS.has(part)))
    .filter((p) => existsSync(join(ROOT, p)))
    .map((p) => readFileSync(join(ROOT, p), 'utf8'))
    .join('\n');
  let failed = false;
  for (const doc of docs) {
    if (!existsSync(doc)) {
      console.log(`== ${doc}\n  no such file`);
      failed = true;
      continue;
    }
    const found = check(doc, files, source, strict);
    console.log(`== ${relative(ROOT, resolve(doc)).split(sep).join('/')}`);
    for (const [label, items] of Object.entries(found)) {
      for (const item of items) console.log(`  ${label}: ${item}`);
    }
    if (Object.values(found).every((items) => items.length === 0)) console.log('  OK');
    failed ||= ['missing path', 'not in the source', 'broken link'].some((k) => found[k].length);
  }
  return failed ? 1 : 0;
}

process.exit(main(process.argv.slice(2)));
