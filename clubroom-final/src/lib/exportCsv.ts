/**
 * exportCsv.ts
 * Shared CSV export utility for Clubroom Operations Playbook.
 *
 * Usage:
 *   import { downloadCsv } from '@/lib/exportCsv';
 *   downloadCsv('players', columns, rows);
 *
 * Each column is { header: string; key: string } where key maps to a row field.
 * Values are automatically quoted and escaped.
 */

export interface CsvColumn<T> {
  header: string;
  /** Key of T, or a function that receives the row and returns a string */
  value: keyof T | ((row: T) => string | number | boolean | null | undefined);
}

/** Escape a cell value for CSV: wrap in quotes, escape internal quotes */
function escapeCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  // If the value contains a comma, newline, or quote — wrap in double quotes
  if (str.includes(',') || str.includes('\n') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Build a CSV string from an array of rows and column definitions.
 */
export function buildCsv<T extends object>(columns: CsvColumn<T>[], rows: T[]): string {
  const header = columns.map(c => escapeCell(c.header)).join(',');
  const body = rows.map(row => {
    return columns.map(col => {
      const val = typeof col.value === 'function'
        ? col.value(row)
        : row[col.value as keyof T];
      return escapeCell(val);
    }).join(',');
  }).join('\n');
  return `${header}\n${body}`;
}

/**
 * Trigger a browser download of a CSV file.
 * @param filename  Suggested filename (without .csv extension)
 * @param columns   Column definitions
 * @param rows      Data rows
 */
export function downloadCsv<T extends object>(
  filename: string,
  columns: CsvColumn<T>[],
  rows: T[],
): void {
  const csv = buildCsv(columns, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href     = url;
  link.download = `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
