type SheetMetadata = { sheets: { properties: { sheetId: number; title: string; gridProperties: { rowCount: number; columnCount: number } } }[] };
type SheetValues = { values?: (string | number | boolean)[][] };

import { publishedEventHeaders } from '../src/lib/calendar/sheets.server';
import { googleRequest, requestHeaders, auditHeaders } from '../src/lib/events/sheets.server';

const sheet = process.env.EVENT_SPREADSHEET_ID;
if (!sheet || !/^[a-zA-Z0-9_-]+$/.test(sheet)) throw new Error('Set EVENT_SPREADSHEET_ID to an existing spreadsheet shared with the service account as Editor.');
const base = `https://sheets.googleapis.com/v4/spreadsheets/${sheet}`;
const metadata = await googleRequest<SheetMetadata>(`${base}?fields=sheets.properties`, 'GET');
const definitions = [
  { title: 'PublishedEvents', rows: 10000, headers: publishedEventHeaders },
  { title: 'PublishedEvents_2', rows: 10000, headers: publishedEventHeaders },
  { title: 'State', rows: 50000, headers: ['Key', 'Private workflow state — do not edit'] },
  { title: 'Requests', rows: 10000, headers: requestHeaders },
  { title: 'Audit', rows: 10000, headers: auditHeaders },
  { title: 'Requests_2', rows: 10000, headers: requestHeaders },
  { title: 'Audit_2', rows: 10000, headers: auditHeaders },
];
const requests: Record<string, unknown>[] = [];
const data = [];
// Validate every existing header before making any changes. Never replace records.
for (const definition of definitions) {
  const existing = metadata.sheets?.find(tab => tab.properties.title === definition.title)?.properties;
  if (existing) {
    const result = await googleRequest<SheetValues>(`${base}/values/${definition.title}!1:1`, 'GET');
    const header = result.values?.[0] ?? [];
    const legacyRequests = ['Requests', 'Requests_2'].includes(definition.title) &&
      [15, 16, 24].includes(header.length) && JSON.stringify(header) === JSON.stringify(requestHeaders.slice(0, header.length));
    if (header.length && !legacyRequests && JSON.stringify(header) !== JSON.stringify(definition.headers)) {
      throw new Error(`Unexpected ${definition.title} headers; inspect the register before continuing.`);
    }
    if (legacyRequests) {
      const contents = await googleRequest<SheetValues>(`${base}/values/${definition.title}`, 'GET');
      if ((contents.values ?? []).slice(1).some(row => row.slice(header.length).some(value => String(value).trim()))) throw new Error('New request columns contain data; reconcile before extending the schema.');
      data.push({ range: `${definition.title}!A1`, values: [requestHeaders] });
    }
    if (!header.length) data.push({ range: `${definition.title}!A1`, values: [definition.headers] });
    requests.push({ updateSheetProperties: {
      properties: { sheetId: existing.sheetId, gridProperties: {
        rowCount: Math.max(existing.gridProperties.rowCount, definition.rows),
        columnCount: Math.max(existing.gridProperties.columnCount, definition.headers.length),
      } }, fields: 'gridProperties.rowCount,gridProperties.columnCount',
    } });
  } else {
    requests.push({ addSheet: { properties: { title: definition.title, gridProperties: {
      rowCount: definition.rows, columnCount: definition.headers.length, frozenRowCount: 1,
    } } } });
    data.push({ range: `${definition.title}!A1`, values: [definition.headers] });
  }
}
if (requests.length) await googleRequest(`${base}:batchUpdate`, 'POST', { requests });
if (data.length) await googleRequest(`${base}/values:batchUpdate`, 'POST', { valueInputOption: 'RAW', data });
// Make the editable public content easy to find, and distinguish private system state.
const prepared = await googleRequest<SheetMetadata>(`${base}?fields=sheets.properties`, 'GET');
const publicSheets = [
  { title: 'PublishedEvents', index: 0 },
  { title: 'PublishedEvents_2', index: 1 },
];
const formatting: Record<string, unknown>[] = [];
for (const pub of publicSheets) {
  const publicSheet = prepared.sheets.find(tab => tab.properties.title === pub.title)?.properties.sheetId;
  if (publicSheet === undefined) throw new Error(`${pub.title} was not created.`);
  formatting.push(
    { updateSheetProperties: { properties: { sheetId: publicSheet, index: pub.index, gridProperties: { frozenRowCount: 1 } }, fields: 'index,gridProperties.frozenRowCount' } },
    { repeatCell: { range: { sheetId: publicSheet, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { backgroundColor: { red: 0.09, green: 0.16, blue: 0.4 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: 'userEnteredFormat' } },
    { repeatCell: { range: { sheetId: publicSheet, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: 12 }, cell: { userEnteredFormat: { numberFormat: { type: 'TEXT' } } }, fields: 'userEnteredFormat.numberFormat' } },
    { setDataValidation: { range: { sheetId: publicSheet, startRowIndex: 1, startColumnIndex: 12, endColumnIndex: 13 }, rule: { condition: { type: 'BOOLEAN' }, strict: true, showCustomUi: true } } },
  );
  for (const [column, values] of [[3, ['student-council', 'academic', 'institute', 'external-event', 'internship']], [8, ['all', 'aiml', 'csbs', 'csds', 'cse', 'it']], [9, ['all', '1', '2', '3', '4', '5', '6', '7', '8']], [10, ['scheduled', 'cancelled']]] as [number, string[]][]) {
    formatting.push({ setDataValidation: { range: { sheetId: publicSheet, startRowIndex: 1, startColumnIndex: column, endColumnIndex: column + 1 }, rule: { condition: { type: 'ONE_OF_LIST', values: values.map(userEnteredValue => ({ userEnteredValue })) }, strict: true, showCustomUi: true } } });
  }
}
for (const tab of prepared.sheets) {
  if (tab.properties.title === 'State') formatting.push({ updateSheetProperties: { properties: { sheetId: tab.properties.sheetId, hidden: true }, fields: 'hidden' } });
  if (['Requests', 'Audit', 'Requests_2', 'Audit_2'].includes(tab.properties.title)) formatting.push({ updateSheetProperties: { properties: { sheetId: tab.properties.sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } });
  if (tab.properties.title === 'Sheet1') {
    const contents = await googleRequest<SheetValues>(`${base}/values/Sheet1`, 'GET');
    if (!(contents.values ?? []).some(row => row.some(value => String(value).trim()))) formatting.push({ updateSheetProperties: { properties: { sheetId: tab.properties.sheetId, hidden: true }, fields: 'hidden' } });
  }
}
await googleRequest(`${base}:batchUpdate`, 'POST', { requests: formatting });
console.log('PublishedEvents and buffer tabs (PublishedEvents_2, Requests_2, Audit_2) prepared with dropdowns, validations, and frozen headers. Private records preserved; State and empty Sheet1 hidden.');

