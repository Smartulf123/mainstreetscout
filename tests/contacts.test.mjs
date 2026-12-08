// @ts-check
import { expect, it } from 'vitest';
import { extractContacts } from '../skills/mainstreetscout/scripts/lib/contacts.mjs';

it('extracts emails and phone numbers from a bio', () => {
  expect(
    extractContacts('Book: hello@studio-a.com or sms +47 900 00 000. hello@studio-a.com'),
  ).toEqual({ emails: ['hello@studio-a.com'], phones: ['+4790000000'] });
  expect(extractContacts('Open Tue to Sat 10-16, since 2026')).toEqual({ emails: [], phones: [] });
});
