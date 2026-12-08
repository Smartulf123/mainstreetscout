// @ts-check
import { expect, it } from 'vitest';
import { parseCsv, toCsv } from '../skills/mainstreetscout/scripts/lib/csv.mjs';

const BOM = String.fromCharCode(0xfeff);

it('quotes commas, quotes, line breaks and keeps emoji', () => {
  const csv = toCsv([{ handle: 'studio_a', bio: 'Kurs, "workshops"\nOslo 🏺' }], ['handle', 'bio']);
  expect(csv).toBe(`${BOM}handle,bio\r\nstudio_a,"Kurs, ""workshops""\nOslo 🏺"\r\n`);
});

it('round-trips through parseCsv', () => {
  const rows = [{ a: 'x,y', b: 'line1\nline2' }];
  expect(parseCsv(toCsv(rows, ['a', 'b']))).toEqual([
    ['a', 'b'],
    ['x,y', 'line1\nline2'],
  ]);
});

it('writes null and undefined as empty cells', () => {
  expect(toCsv([{ a: null, b: undefined }], ['a', 'b'])).toBe(`${BOM}a,b\r\n,\r\n`);
});

it('joins arrays with semicolons', () => {
  expect(toCsv([{ a: ['x', 'y'] }], ['a'])).toBe(`${BOM}a\r\nx; y\r\n`);
});

it('reads LF files without a BOM', () => {
  expect(parseCsv('name,url\nA,https://instagram.com/a\n')).toEqual([
    ['name', 'url'],
    ['A', 'https://instagram.com/a'],
  ]);
});

it('stops spreadsheets reading text as a formula or a number', () => {
  const csv = toCsv(
    [{ bio: '=HYPERLINK("http://x","click")', phones: '+4791234567', other: '0301234567', n: 42 }],
    ['bio', 'phones', 'other', 'n'],
  );
  const [, row] = parseCsv(csv);
  expect(row).toEqual(['\'=HYPERLINK("http://x","click")', "'+4791234567", "'0301234567", '42']);
  for (const start of ['-', '@', '\t']) {
    expect(parseCsv(toCsv([{ a: `${start}x` }], ['a']))[1][0]).toBe(`'${start}x`);
  }
});
