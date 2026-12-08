// @ts-check
import { expect, it } from 'vitest';
import { findPhrases } from '../skills/mainstreetscout/scripts/lib/phrases.mjs';

it('matches whole phrases and quotes the surrounding text', () => {
  const hits = findPhrases(
    'Dreiekurs hver lørdag. Påmelding: Vipps 650 kr eller send meg en melding!',
    ['vipps', 'send meg en melding', 'kurs'],
  );
  expect(hits.map((h) => h.phrase)).toEqual(['vipps', 'send meg en melding']);
  expect(hits[0].quote).toContain('Vipps 650 kr');
});

it('does not match inside other words', () => {
  expect(findPhrases('Paypalooza and pixel art', ['paypal', 'pix'])).toEqual([]);
});

it('matches phrases that start or end with punctuation-free accents', () => {
  expect(findPhrases('Inscripción abierta', ['inscripción']).length).toBe(1);
});
