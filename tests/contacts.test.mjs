// @ts-check
import { expect, it } from 'vitest';
import { extractContacts } from '../skills/mainstreetscout/scripts/lib/contacts.mjs';

it('extracts emails and phone numbers from a bio', () => {
  expect(
    extractContacts('Book: hello@studio-a.com or sms +47 900 00 000. hello@studio-a.com'),
  ).toEqual({ emails: ['hello@studio-a.com'], phones: ['+4790000000'] });
  expect(extractContacts('Open Tue to Sat 10-16, since 2026')).toEqual({ emails: [], phones: [] });
});

it.each([
  'Åpent tir-fre 10.00-17.00',
  'Kurs 2026-12-08',
  'Pris 1 500 - 2 000 kr',
  'Org.nr 912 345 678',
  'orgnr: 912345678',
  'est. 2015-2020',
  'Open 09:30 - 18:00',
])('does not read %s as a phone number', (bio) => {
  expect(extractContacts(bio).phones).toEqual([]);
});

it.each([
  ['Ring 22 33 44 55', '22334455'],
  ['+44 20 7946 0958', '+442079460958'],
  ['Tel. 030-1234567', '0301234567'],
  ['WhatsApp +47 900.00.000', '+4790000000'],
])('still reads %s as a phone number', (bio, phone) => {
  expect(extractContacts(bio).phones).toEqual([phone]);
});
