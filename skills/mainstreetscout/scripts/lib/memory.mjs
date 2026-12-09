// @ts-check
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** @typedef {{ handle: string, status: string, firstListed: string, run: string, note: string }} MemoryRow */

export const MEMORY_FILE = 'remembered-leads.md';

const HEADER = [
  '# Remembered leads',
  '',
  'Runs with memory turned on skip every account in this table. Change the status and note',
  'columns as you like (for example contacted, replied, not a fit). Delete a row to see that',
  'account in future runs again.',
  '',
  '| Account | Status | First listed | Run | Note |',
  '|---|---|---|---|---|',
];

const ROW = /^\|\s*@([a-z0-9._]{1,30})\s*\|/i;

/** @param {string} cell */
const clean = (cell) => cell.replace(/\|/g, '/').trim();

/**
 * @param {string} baseDir folder that holds the run folders
 * @returns {Map<string, MemoryRow>}
 */
export function readMemory(baseDir) {
  /** @type {Map<string, MemoryRow>} */
  const memory = new Map();
  const file = path.join(baseDir, MEMORY_FILE);
  if (!existsSync(file)) return memory;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = ROW.exec(line.trim());
    if (!match) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
    const handle = match[1].toLowerCase();
    memory.set(handle, {
      handle,
      status: cells[1]?.trim() || 'new',
      firstListed: cells[2]?.trim() ?? '',
      run: cells[3]?.trim() ?? '',
      note: cells.slice(4).join('|').trim(),
    });
  }
  return memory;
}

/**
 * Adds leads the user was shown; rows already there keep the user's status and note.
 * @param {string} baseDir
 * @param {string} runName
 * @param {string[]} handles
 * @param {string} today
 * @returns {{ file: string, added: number, total: number }}
 */
export function rememberLeads(baseDir, runName, handles, today) {
  const memory = readMemory(baseDir);
  let added = 0;
  for (const raw of handles) {
    const handle = raw.toLowerCase();
    if (memory.has(handle)) continue;
    memory.set(handle, { handle, status: 'new', firstListed: today, run: runName, note: '' });
    added++;
  }
  const rows = [...memory.values()].map(
    (r) =>
      `| @${r.handle} | ${clean(r.status)} | ${clean(r.firstListed)} | ${clean(r.run)} | ${clean(r.note)} |`,
  );
  const file = path.join(baseDir, MEMORY_FILE);
  writeFileSync(file, `${[...HEADER, ...rows].join('\n')}\n`);
  return { file, added, total: memory.size };
}
