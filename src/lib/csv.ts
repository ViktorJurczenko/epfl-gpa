/**
 * A small CSV parser, used to load the catalog in src/catalog/data/. It is
 * strict on purpose: a file it can't read in exactly one way is refused with
 * the line to fix, since a wrong guess would show students wrong credits.
 */

/** One line of data, under the header. */
export interface CsvRecord {
  /** The line of the file this record starts on, counted from 1 like an editor does. */
  line: number;
  /** Column name -> value, exactly as written in the file (spaces are kept). */
  values: Record<string, string>;
}

/** A whole CSV text, once read. */
export interface CsvTable {
  /** The column names, in the order of the header. */
  columns: string[];
  records: CsvRecord[];
}

/** One line of the file, before its fields get their column names. */
interface Row {
  line: number;
  fields: string[];
}

/**
 * Stops the reading because the text is malformed.
 *
 * @param line the line to fix, counted from 1
 * @param message what is wrong with it
 * @returns never: it always throws
 * @throws an error such as "line 3: a quoted field is never closed"
 */
function fail(line: number, message: string): never {
  throw new Error(`line ${line}: ${message}`);
}

/**
 * Counts the line breaks of a text.
 *
 * @param text any text
 * @returns how many line breaks it has, 0 when it is on one line
 */
function countLineBreaks(text: string): number {
  return text.split('\n').length - 1;
}

/**
 * Finds the separator of a file from its header: `,`, or `;` as Excel writes in
 * many European countries.
 *
 * @param text the text of the file
 * @returns the separator used between the column names
 * @throws when the header uses both, or neither
 */
function detectSeparator(text: string): ',' | ';' {
  // A quoted column name may contain either character, so it doesn't count.
  const header = text.replace(/"[^"]*"/g, '').split('\n', 1)[0];
  const hasComma = header.includes(',');
  const hasSemicolon = header.includes(';');
  if (hasComma && hasSemicolon) fail(1, 'the header uses both "," and ";" as separator');
  if (!hasComma && !hasSemicolon) fail(1, 'the header has no "," or ";" between its columns');
  return hasComma ? ',' : ';';
}

/**
 * Cuts a text into rows of fields, without giving the first one a special role.
 * It moves through the text once, so an instance is used for one reading only.
 */
class RowReader {
  private readonly text: string;
  private readonly separator: string;
  /** The index of the next character to read. */
  private position = 0;
  /** The line of that character, for the error messages. */
  private line = 1;

  /**
   * Prepares the reading of a text, from its first character.
   *
   * @param text the text to read
   * @param separator the character between two fields
   */
  constructor(text: string, separator: string) {
    this.text = text;
    this.separator = separator;
  }

  /**
   * Reads every row of the text.
   *
   * @returns the rows, the header included
   * @throws when a field is badly quoted
   */
  readRows(): Row[] {
    const rows: Row[] = [];
    // A line break at the very end closes the last row, it doesn't open a new one.
    while (this.position < this.text.length) rows.push(this.readRow());
    return rows;
  }

  /**
   * Reads one row, and moves to the start of the next one.
   *
   * @returns the fields of the row, and the line it starts on
   * @throws when a field is badly quoted
   */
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

  /**
   * Reads one field, quoted or not, and moves past it.
   *
   * @returns the value of the field, without its quotes
   * @throws when its quotes are never closed
   */
  private readField(): string {
    return this.text[this.position] === '"' ? this.readQuotedField() : this.readPlainField();
  }

  /**
   * Reads a field that starts with a quote, and moves past its closing quote.
   *
   * @returns the value, where each doubled quote is one quote again
   * @throws when the quotes are never closed
   */
  private readQuotedField(): string {
    // Up to the closing quote. A doubled quote stands for one quote character.
    const match = this.matchHere(/"([^"]*(?:""[^"]*)*)"/y);
    if (!match) fail(this.line, 'a quoted field is never closed');
    this.line += countLineBreaks(match[0]);
    return match[1].replaceAll('""', '"');
  }

  /**
   * Reads a field without quotes, and moves to the separator or line break that
   * ends it.
   *
   * @returns the value, '' for an empty field
   */
  private readPlainField(): string {
    const pattern = this.separator === ',' ? /[^,"\r\n]*/y : /[^;"\r\n]*/y;
    // This pattern also matches nothing at all: an empty field.
    return this.matchHere(pattern)?.[0] ?? '';
  }

  /**
   * Moves past the line break that ends a row, or does nothing at the end of
   * the text.
   *
   * @throws when something else follows the last field, such as a stray quote
   */
  private readRowEnd(): void {
    if (this.position === this.text.length) return;
    if (!this.matchHere(/\r?\n/y)) {
      const next = JSON.stringify(this.text[this.position]);
      fail(this.line, `unexpected ${next}: quote the whole field, and double the quotes inside it`);
    }
    this.line += 1;
  }

  /**
   * Matches a pattern at the current position, and moves past the match.
   *
   * @param pattern a sticky pattern (flag `y`), which can't match further on
   * @returns the match, or null when there is none and the position is unchanged
   */
  private matchHere(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.position;
    const match = pattern.exec(this.text);
    if (match) this.position = pattern.lastIndex;
    return match;
  }
}

/**
 * Checks the column names of a header.
 *
 * @param columns the names, in the order of the header
 * @throws when one is empty, or used twice
 */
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
 * @param csv the text of the file, in UTF-8
 * @returns the columns, and one record per line under the header
 * @throws when the text is malformed. The message starts with the line number:
 * "line 3: a quoted field is never closed"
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
