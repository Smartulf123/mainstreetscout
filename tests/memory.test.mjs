// @ts-check
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';
import {
  MEMORY_FILE,
  readMemory,
  rememberLeads,
} from '../skills/mainstreetscout/scripts/lib/memory.mjs';

/** @type {string} */
let base;
beforeEach(() => {
  base = mkdtempSync(path.join(tmpdir(), 'mss-memory-'));
});

it('reads nothing when there is no memory file', () => {
  expect(readMemory(base).size).toBe(0);
});

it('writes a markdown table of listed leads and reads it back', () => {
  rememberLeads(base, '2026-12-09-pottery', ['studio_a', 'studio.b'], '2026-12-09');
  const text = readFileSync(path.join(base, MEMORY_FILE), 'utf8');
  expect(text).toContain('| @studio_a | new | 2026-12-09 | 2026-12-09-pottery |  |');
  const memory = readMemory(base);
  expect([...memory.keys()]).toEqual(['studio_a', 'studio.b']);
  expect(memory.get('studio.b')).toEqual({
    handle: 'studio.b',
    status: 'new',
    firstListed: '2026-12-09',
    run: '2026-12-09-pottery',
    note: '',
  });
});

it('keeps the status and note the user edited, and adds only new leads', () => {
  rememberLeads(base, 'run-1', ['studio_a'], '2026-12-01');
  const file = path.join(base, MEMORY_FILE);
  writeFileSync(
    file,
    readFileSync(file, 'utf8').replace(
      '| @studio_a | new | 2026-12-01 | run-1 |  |',
      '| @Studio_A | contacted | 2026-12-01 | run-1 | wrote 3 Dec, likes Tuesdays |',
    ),
  );
  rememberLeads(base, 'run-2', ['studio_a', 'studio_c'], '2026-12-09');
  const memory = readMemory(base);
  expect(memory.get('studio_a')).toMatchObject({
    status: 'contacted',
    run: 'run-1',
    note: 'wrote 3 Dec, likes Tuesdays',
  });
  expect(memory.get('studio_c')).toMatchObject({ status: 'new', run: 'run-2' });
});

it('ignores lines that are not lead rows', () => {
  writeFileSync(
    path.join(base, MEMORY_FILE),
    '# Remembered leads\n\nSome text | with a pipe\n\n| Account | Status |\n|---|---|\n| @real_one | replied | 2026-11-01 | r | |\n',
  );
  expect([...readMemory(base).keys()]).toEqual(['real_one']);
});
