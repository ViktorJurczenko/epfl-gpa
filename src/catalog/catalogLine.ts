/**
 * Reads the lines of a catalog file and the cells every file has in common: a
 * name, credits, a "yes". Each check that fails names the file and the line to
 * fix. readCourses.ts and readRequirements.ts build on it.
 */
import { parseCsv } from '../lib/csv';
import type { CsvRecord } from '../lib/csv';

/** A line of a file, with what is needed to report a problem in it. */
export interface Line {
  file: string;
  /** Counted from 1, like an editor does. */
  number: number;
  /** Column name -> value. */
  values: Record<string, string>;
}

/**
 * Stops the reading of the catalog because of a wrong line.
 *
 * @param line the line to fix
 * @param message what is wrong with it
 * @returns never: it always throws
 * @throws an error such as "physics.csv, line 12: the name is empty"
 */
export function fail(line: Line, message: string): never {
  throw new Error(`${line.file}, line ${line.number}: ${message}`);
}

/**
 * Adds the file name to a record of the CSV parser, and checks its spaces. An
 * invisible space would make "Algebra " and "Algebra" two different courses.
 *
 * @param file the name of the file, for the error messages
 * @param record the record, as parseCsv gives it
 * @returns the line, with its values unchanged
 * @throws when a value starts or ends with a space
 */
function toLine(file: string, record: CsvRecord): Line {
  const line = { file, number: record.line, values: record.values };
  for (const [column, value] of Object.entries(record.values)) {
    if (value !== value.trim()) fail(line, `"${column}" starts or ends with a space`);
  }
  return line;
}

/**
 * Reads the lines of a file, after checking that it has the right columns.
 *
 * @param file the name of the file, for the error messages
 * @param csv the text of the file
 * @param expectedColumns the columns it must have, in any order
 * @returns one Line per line of the file, without the header
 * @throws when the text is not valid CSV, when a column is missing or unknown,
 * or when a value starts or ends with a space
 */
export function readLines(file: string, csv: string, expectedColumns: string[]): Line[] {
  let table;
  try {
    table = parseCsv(csv);
  } catch (error) {
    throw new Error(`${file}, ${(error as Error).message}`, { cause: error });
  }
  const { columns, records } = table;
  const missing = expectedColumns.filter((column) => !columns.includes(column));
  if (missing.length > 0) throw new Error(`${file}, line 1: missing column ${missing.join(', ')}`);
  const unknown = columns.filter((column) => !expectedColumns.includes(column));
  if (unknown.length > 0) throw new Error(`${file}, line 1: unknown column ${unknown.join(', ')}`);
  return records.map((record) => toLine(file, record));
}

/**
 * Reads the "name" cell of a line.
 *
 * @param line a line of a file with a "name" column
 * @returns the name, never empty
 * @throws when the cell is empty
 */
export function readName(line: Line): string {
  const { name } = line.values;
  if (name === '') fail(line, 'the name is empty');
  return name;
}

/**
 * Reads the "credits" cell of a line.
 *
 * @param line a line of a file with a "credits" column
 * @returns the ECTS credits, above 0
 * @throws when the cell is empty, 0, negative or not a number
 */
export function readCredits(line: Line): number {
  const text = line.values.credits;
  const credits = /^\d+(\.\d+)?$/.test(text) ? Number(text) : 0;
  if (credits <= 0) fail(line, `credits must be a positive number, not "${text}"`);
  return credits;
}

/**
 * Reads a cell that holds "yes" or nothing.
 *
 * @param line the line that holds the cell
 * @param column the column of the cell
 * @returns true for "yes", false for an empty cell
 * @throws when the cell holds anything else, such as "true"
 */
export function readYes(line: Line, column: string): boolean {
  const value = line.values[column];
  if (value !== '' && value !== 'yes') {
    fail(line, `"${column}" must be "yes" or empty, not "${value}"`);
  }
  return value === 'yes';
}

/**
 * Checks that no two items of a file share a value, such as a course code.
 *
 * @param items what was read from the file, in the order of its lines
 * @param label what the value is, for the error message ("code")
 * @param valueOf gives the value of an item
 * @throws at the first item whose value is already used on an earlier line
 */
export function checkUnique<T extends { line: Line }>(
  items: T[],
  label: string,
  valueOf: (item: T) => string,
): void {
  const firstLines = new Map<string, number>();
  for (const item of items) {
    const value = valueOf(item);
    const firstLine = firstLines.get(value);
    if (firstLine !== undefined) {
      fail(item.line, `${label} "${value}" is already on line ${firstLine}`);
    }
    firstLines.set(value, item.line.number);
  }
}
