import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../src/lib/csv';

/** The values of each record, without their line numbers. */
function valuesOf(csv: string) {
  return parseCsv(csv).records.map(({ values }) => values);
}

describe('parseCsv', () => {
  it('names each value after its column and gives the line it is on', () => {
    expect(parseCsv('code,name\nCS-250,Algorithms I\nCS-202,Computer systems\n')).toEqual({
      columns: ['code', 'name'],
      records: [
        { line: 2, values: { code: 'CS-250', name: 'Algorithms I' } },
        { line: 3, values: { code: 'CS-202', name: 'Computer systems' } },
      ],
    });
  });

  it('gives no record for a file with only a header', () => {
    expect(parseCsv('a,b')).toEqual({ columns: ['a', 'b'], records: [] });
  });

  it.each([
    ['a semicolon file', 'a;b\n1;x, y\n', { a: '1', b: 'x, y' }],
    ['a semicolon in a comma file', 'a,b\n1,x; y\n', { a: '1', b: 'x; y' }],
    ['CRLF line breaks', 'a,b\r\n1,2\r\n', { a: '1', b: '2' }],
    ['a last line without a line break', 'a,b\n1,2', { a: '1', b: '2' }],
    ['a leading byte order mark', '\uFEFFa,b\n1,2\n', { a: '1', b: '2' }],
    ['a quoted first column after a byte order mark', '\uFEFF"a",b\n1,2\n', { a: '1', b: '2' }],
    ['empty fields, the last one included', 'a,b,c\n,,\n', { a: '', b: '', c: '' }],
    ['spaces, which are kept', 'a,b\n 1 ,2\n', { a: ' 1 ', b: '2' }],
    ['a quoted separator', 'a,b\n"1,5",2\n', { a: '1,5', b: '2' }],
    ['doubled quotes', 'a,b\n"say ""hi""",""""\n', { a: 'say "hi"', b: '"' }],
    ['an empty quoted field', 'a,b\n"",2\n', { a: '', b: '2' }],
    ['a quoted separator in the header', '"a;b",c\n1,2\n', { 'a;b': '1', c: '2' }],
  ])('reads %s', (_, csv, expected) => {
    expect(valuesOf(csv)).toEqual([expected]);
  });

  it('keeps line breaks inside quotes, and still counts lines like an editor', () => {
    // Line 1 is the header, the first record fills lines 2 to 4, the next is on 5.
    expect(parseCsv('a,b\n"x\ny\r\nz",1\nw,2\n').records).toEqual([
      { line: 2, values: { a: 'x\ny\r\nz', b: '1' } },
      { line: 5, values: { a: 'w', b: '2' } },
    ]);
  });

  it.each([
    ['an empty file', '', 'line 1: the file is empty'],
    ['only a byte order mark', '\uFEFF', 'line 1: the file is empty'],
    ['both separators in the header', 'a,b;c\n', 'line 1: the header uses both'],
    ['no separator in the header', 'a\n1\n', 'line 1: the header has no'],
    ['a column without a name', 'a,,c\n', 'line 1: column 2 has no name'],
    ['two columns with one name', 'a,b,a\n', 'line 1: two columns are named "a"'],
    ['a missing field', 'a,b\n1,2\n3\n', 'line 3: 1 fields instead of 2'],
    ['an extra field', 'a,b\n1,2,3\n', 'line 2: 3 fields instead of 2'],
    ['an empty line', 'a,b\n\n1,2\n', 'line 2: 1 fields instead of 2'],
    ['a quote that is never closed', 'a,b\n1,2\n"3,4\n5,6\n', 'line 3: a quoted field is never'],
    ['a quote inside a plain field', 'a,b\n1,x"y"\n', 'line 2: unexpected "\\""'],
    ['text after a closing quote', 'a,b\n"1"x,2\n', 'line 2: unexpected "x"'],
    ['a carriage return alone', 'a,b\n1,2\r3,4\n', 'line 2: unexpected "\\r"'],
    ['a file not saved as UTF-8', 'a,b\n1,2\n3,\uFFFDtudes\n', 'line 3: a character is not saved'],
  ])('refuses %s, naming the line', (_, csv, message) => {
    expect(() => parseCsv(csv)).toThrow(message);
  });
});
