import { publishedEventHeaders, readPublishedEvents } from '../src/lib/server/calendar/sheets';
import { publicCalendarConfig } from '../src/lib/server/calendar/feed';
import { eventConfig } from '../src/lib/server/events/config';
import { googleRequest, requestHeaders, auditHeaders } from '../src/lib/server/events/sheets';
import { verifySmtpConnection } from '../src/lib/server/events/email';

// Read-only readiness check: no emails, event requests or publications are created.
try {
  const enabled = process.env.EVENT_REQUESTS_ENABLED;
  try {
    process.env.EVENT_REQUESTS_ENABLED = 'true';
    eventConfig();
  } finally {
    if (enabled === undefined) delete process.env.EVENT_REQUESTS_ENABLED;
    else process.env.EVENT_REQUESTS_ENABLED = enabled;
  }
  const sheet = process.env.EVENT_SPREADSHEET_ID;
  if (!sheet || !/^[a-zA-Z0-9_-]+$/.test(sheet)) throw new Error('Missing spreadsheet ID.');
  for (const [title, expected] of [
    ['State', ['Key', 'Private workflow state — do not edit']],
    ['PublishedEvents', publishedEventHeaders],
    ['Requests', requestHeaders], ['Audit', auditHeaders],
    ['PublishedEvents_2', publishedEventHeaders],
    ['Requests_2', requestHeaders], ['Audit_2', auditHeaders],
  ]) {
    const result = await googleRequest<{ values?: string[][] }>(`https://sheets.googleapis.com/v4/spreadsheets/${sheet}/values/${title}!1:1`, 'GET');
    if (JSON.stringify(result.values?.[0]) !== JSON.stringify(expected)) throw new Error(`Check ${title} headers or run events:prepare.`);
  }
  publicCalendarConfig();
  const events = await readPublishedEvents(sheet);
  console.log(`Public calendar data validated: ${events.length} events.`);
  await verifySmtpConnection();
  console.log('Sheets read access and SMTP authentication passed. This does not prove Editor access or email delivery.');
  console.log('After configuration review, enable EVENT_REQUESTS_ENABLED and submit one test request.');
} catch (error) {
  console.error(error instanceof Error ? error.message : "Integration check failed.");
  process.exitCode = 1;
}
