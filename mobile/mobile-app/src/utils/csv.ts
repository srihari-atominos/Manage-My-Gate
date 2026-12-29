export type CsvValue = string | number | null | undefined;
export type CsvColumn<T> = [title: string, read: (row: T) => CsvValue];

const cell = (value: CsvValue) => {
  const text = String(value ?? '');
  // A name typed as "=..." must stay text when the file is opened in a spreadsheet.
  const safe = /^[=@\-\t\r]/.test(text) || (text.startsWith('+') && !/^\+[\d\s]+$/.test(text)) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** The leading mark makes Excel read names in Indian languages correctly. */
export const toCsv = <T,>(columns: CsvColumn<T>[], rows: T[]): string =>
  `\uFEFF${[columns.map(([title]) => cell(title)), ...rows.map((row) => columns.map(([, read]) => cell(read(row))))]
    .map((cells) => cells.join(','))
    .join('\r\n')}`;

const pad = (n: number) => String(n).padStart(2, '0');
/** One fixed form, which spreadsheets sort and read as a date. */
export const csvTime = (iso?: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
