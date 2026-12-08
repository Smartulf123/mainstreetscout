#!/usr/bin/env node
// @ts-check
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EM_DASH = String.fromCharCode(0x2014);
// Paths with a file extension; folder mentions such as "hints/" are not checked.
const FILE_REFERENCE = /\b(?:references|scripts|hints)\/[\w./-]*\.[a-z]+/g;

/**
 * Checks SKILL.md against the Agent Skills frontmatter rules and this repo's own rules.
 * @param {string} text
 * @param {string} skillDir
 * @returns {{ ok: true } | { ok: false, errors: string[] }}
 */
export function checkSkill(text, skillDir) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) return { ok: false, errors: ['frontmatter is missing'] };
  const [, frontmatter, body] = match;

  /** @param {string} key */
  const field = (key) => new RegExp(`^${key}:\\s*(.*)$`, 'm').exec(frontmatter)?.[1]?.trim() ?? '';
  const name = field('name');
  const description = field('description');

  /** @type {string[]} */
  const errors = [];
  if (name !== 'mainstreetscout') errors.push('name must be mainstreetscout');
  if (description.length < 1 || description.length > 1024) {
    errors.push('description must be 1 to 1024 characters');
  }
  if (!/instagram/i.test(description)) errors.push('description must mention Instagram');
  if (body.split('\n').length >= 500) errors.push('body must be under 500 lines');
  for (const ref of new Set(body.match(FILE_REFERENCE) ?? [])) {
    if (!existsSync(path.join(skillDir, ref))) errors.push(`missing file: ${ref}`);
  }
  if (text.includes(EM_DASH)) errors.push('em dash found');
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const skillDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = checkSkill(readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8'), skillDir);
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (!result.ok) process.exitCode = 1;
}
