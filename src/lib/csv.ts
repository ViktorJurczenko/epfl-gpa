// A small CSV parser, used to load the catalog in src/catalog/data/. It is
// strict on purpose: a file it can't read in exactly one way is refused with
// the line to fix, since a wrong guess would show students wrong credits.

export interface CsvRecord {
  /** The line of the file this record starts on, counted from 1 like an editor does. */
  line: number;
  /** Column name -> value, exactly as written in the file (spaces are kept). */
  values: Record<string, string>;
}

export interface CsvTable {
  columns: string[];
  records: CsvRecord[];
}

interface Row {
  line: number;
  fields: string[];
}

function fail(line: number, message: string): never {
  throw new Error(`line ${line}: ${message}`);
}

function countLineBreaks(text: string): number {
  return text.split('\n').length - 1;
}

/** The separator of the header line: `,`, or `;` as Excel writes in many European countries. */
function detectSeparator(text: string): ',' | ';' {
  // A quoted column name may contain either character, so it doesn't count.
  const header = text.replace(/"[^"]*"/g, '').split('\n', 1)[0];
  const hasComma = header.includes(',');
  const hasSemicolon = header.includes(';');
  if (hasComma && hasSemicolon) fail(1, 'the header uses both "," and ";" as separator');
  if (!hasComma && !hasSemicolon) fail(1, 'the header has no "," or ";" between its columns');
  return hasComma ? ',' : ';';
}

/** Reads the whole text into rows of fields, without giving the first one a special role. */
class RowReader {
  private readonly text: string;
  private readonly separator: string;
  private position = 0;
  private line = 1;

  constructor(text: string, separator: string) {
    this.text = text;
    this.separator = separator;
  }

  readRows(): Row[] {
    const rows: Row[] = [];
    // A line break at the very end closes the last row, it doesn't open a new one.
    while (this.position < this.text.length) rows.push(this.readRow());
    return rows;
  }

  private readRow(): Row {
    const line = this.line;
    const fields = [this.readField()];
    while (this.text[this.position] === this.separator) {
      this.position += 1;
      fields.push(this.readField());
    }
    this.readRowEnd();
    return { line, fields };
  }

  private readField(): string {
    return this.text[this.position] === '"' ? this.readQuotedField() : this.readPlainField();
  }

  private readQuotedField(): string {
    // Up to the closing quote. A doubled quote stands for one quote character.
    const match = this.matchHere(/"([^"]*(?:""[^"]*)*)"/y);
    if (!match) fail(this.line, 'a quoted field is never closed');
    this.line += countLineBreaks(match[0]);
    return match[1].replaceAll('""', '"');
  }

  private readPlainField(): string {
    const pattern = this.separator === ',' ? /[^,"\r\n]*/y : /[^;"\r\n]*/y;
    // This pattern also matches nothing at all: an empty field.
    return this.matchHere(pattern)?.[0] ?? '';
  }

  private readRowEnd(): void {
    if (this.position === this.text.length) return;
    if (!this.matchHere(/\r?\n/y)) {
      const next = JSON.stringify(this.text[this.position]);
      fail(this.line, `unexpected ${next}: quote the whole field, and double the quotes inside it`);
    }
    this.line += 1;
  }

  /** Matches a sticky (`y`) pattern at the current position, and moves past it. */
  private matchHere(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.position;
    const match = pattern.exec(this.text);
    if (match) this.position = pattern.lastIndex;
    return match;
  }
}

function checkColumns(columns: string[]): void {
  columns.forEach((column, index) => {
    if (column === '') fail(1, `column ${index + 1} has no name`);
    if (columns.indexOf(column) !== index) fail(1, `two columns are named "${column}"`);
  });
}

/**
 * Reads a CSV text whose first line names the columns. Fields are separated by
 * `,` or `;` (the header decides), and may be quoted to hold a separator, a
 * line break or a doubled quote.
 *
 * @throws when the text is malformed. The message starts with the line number:
 * "line 3: a quoted field is never closed".
 */
export function parseCsv(csv: string): CsvTable {
  // Excel starts a UTF-8 file with an invisible byte order mark.
  const text = csv.replace(/^\uFEFF/, '');
  if (text === '') fail(1, 'the file is empty');
  // What a decoder puts in place of bytes that aren't UTF-8.
  const unreadable = text.indexOf('\uFFFD');
  if (unreadable !== -1) {
    fail(countLineBreaks(text.slice(0, unreadable)) + 1, 'a character is not saved as UTF-8');
  }

  const [header, ...rows] = new RowReader(text, detectSeparator(text)).readRows();
  const columns = header.fields;
  checkColumns(columns);
  const records = rows.map(({ line, fields }) => {
    if (fields.length !== columns.length) {
      fail(line, `${fields.length} fields instead of ${columns.length}`);
    }
    return { line, values: Object.fromEntries(columns.map((name, i) => [name, fields[i]])) };
  });
  return { columns, records };
}
