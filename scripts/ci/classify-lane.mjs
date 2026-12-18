#!/usr/bin/env node
/**
 * Classify a git diff into a CI lane.
 *
 * docs         — docs/process files only. Skip org validation and post-merge deploy.
 * automation   — Playwright files, optionally plus docs. Run Playwright, skip metadata dry-run/deploy.
 * salesforce   — anything else, including CI, force-app, package files, or an empty/unknown diff.
 *
 * Fail closed: unknown or empty diffs take the Salesforce lane.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DOCS_EXACT = new Set([
  'README.md',
  'LICENSE',
  'LICENSE.md',
  '.cursorrules',
  '.github/pull_request_template.md',
]);

const DOCS_PREFIXES = [
  'docs/',
  '.github/ISSUE_TEMPLATE/',
  '.cursor/rules/',
];

const AUTOMATION_PREFIXES = ['playwright/'];

export function normalizePath(filePath) {
  return String(filePath || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .trim();
}

export function isDocsPath(filePath) {
  const path = normalizePath(filePath);
  if (!path) return false;
  if (DOCS_EXACT.has(path)) return true;
  return DOCS_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function isAutomationPath(filePath) {
  const path = normalizePath(filePath);
  if (!path) return false;
  return AUTOMATION_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function classifyFiles(files) {
  const paths = [...new Set((files || []).map(normalizePath).filter(Boolean))];
  if (paths.length === 0) return 'salesforce';

  let sawAutomation = false;
  for (const path of paths) {
    if (isDocsPath(path)) continue;
    if (isAutomationPath(path)) {
      sawAutomation = true;
      continue;
    }
    return 'salesforce';
  }
  return sawAutomation ? 'automation' : 'docs';
}

export function listChangedFiles({ base, head, threeDot = false }) {
  if (!base || !head) {
    throw new Error('Both --base and --head are required to list changed files.');
  }
  if (/^0+$/.test(base)) {
    return null;
  }
  const range = threeDot ? `${base}...${head}` : `${base}..${head}`;
  const output = execFileSync('git', ['diff', '--name-only', '--no-renames', range], {
    encoding: 'utf8',
  });
  return output.split(/\r?\n/).map(normalizePath).filter(Boolean);
}

function parseArgs(argv) {
  const args = { base: '', head: '', threeDot: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--base') args.base = argv[++i] || '';
    else if (token === '--head') args.head = argv[++i] || '';
    else if (token === '--three-dot') args.threeDot = true;
  }
  return args;
}

function writeGithubOutput(lane) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  appendFileSync(outputPath, `lane=${lane}\n`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let files;
  try {
    files = listChangedFiles(args);
  } catch (error) {
    console.error(`Classifier could not read the diff: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const lane = files === null ? 'salesforce' : classifyFiles(files);
  const listed = files === null ? ['<unknown first push or missing base>'] : files;
  console.error(`Changed files (${listed.length}):`);
  for (const file of listed) console.error(`- ${file}`);
  console.error(`Lane: ${lane}`);
  writeGithubOutput(lane);
  console.log(lane);
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  main();
}
