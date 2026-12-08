// @ts-check
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkSkill } from '../skills/mainstreetscout/scripts/check-skill.mjs';

const dir = 'skills/mainstreetscout';

it('accepts the real SKILL.md', () => {
  expect(checkSkill(readFileSync(`${dir}/SKILL.md`, 'utf8'), dir)).toEqual({ ok: true });
});

it.each([
  ['---\nname: other\ndescription: Instagram\n---\nbody', 'name must be mainstreetscout'],
  [
    '---\nname: mainstreetscout\ndescription: finds leads\n---\nbody',
    'description must mention Instagram',
  ],
  [
    '---\nname: mainstreetscout\ndescription: Instagram\n---\nSee references/missing.md',
    'missing file: references/missing.md',
  ],
  ['---\nname: mainstreetscout\ndescription: Instagram\n---\nfast — simple', 'em dash found'],
  ['no frontmatter here', 'frontmatter is missing'],
])('rejects case %#', (text, error) => {
  const result = checkSkill(text, dir);
  expect(result.ok).toBe(false);
  expect(!result.ok && result.errors).toContain(error);
});

it('rejects a body of 500 lines or more', () => {
  const text = `---\nname: mainstreetscout\ndescription: Instagram\n---\n${'line\n'.repeat(500)}`;
  expect(checkSkill(text, dir)).toEqual({ ok: false, errors: ['body must be under 500 lines'] });
});
