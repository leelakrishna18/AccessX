function sanitizeCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Mitigate CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers, rows) {
  const headerLine = headers.map((h) => sanitizeCell(h.label)).join(',');
  const lines = rows.map((row) =>
    headers.map((h) => sanitizeCell(typeof h.accessor === 'function' ? h.accessor(row) : row[h.key])).join(',')
  );
  return [headerLine, ...lines].join('\r\n');
}
