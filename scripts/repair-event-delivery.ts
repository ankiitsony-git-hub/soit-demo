import type { RequestRecord } from '../src/lib/events/types';
import { eventRuntime } from '../src/lib/server/events/runtime';
import { SheetStore } from '../src/lib/server/events/sheets';

const { workflow, config } = eventRuntime();
const id = process.argv[2];
if (id) {
  const purpose = process.argv[3];
  if (purpose) {
    if ((purpose !== "verify" && purpose !== "review") || process.argv[4] !== '--confirmed-delivery-checked') throw new Error('To replace a link, check the mailbox first, then specify verify/review and --confirmed-delivery-checked.');
    await workflow.reissue(id, purpose);
  }
  await workflow.deliver(id);
  const record = await workflow.get(id);
  console.log(JSON.stringify({ id, status: record.status, sheetCurrent: record.revision === record.syncedRevision, mail: record.mail, publication: record.publication, reviewers: record.reviewRecipients?.map(({ id, state }) => ({ id, state })) }));
} else {
  let count = 0;
  for (const record of await new SheetStore(config.sheet).listRequests<RequestRecord>()) {
    if (record.publication?.status === "queued" || record.syncedRevision < record.revision || (record.status === 'Awaiting verification' && record.mail.verify === 'queued') || (record.status === 'Pending' && (record.mail.review === 'queued' || record.reviewRecipients?.some(recipient => recipient.state === 'queued')))) {
      await workflow.deliver(record.id);
      count++;
    }
    if (Object.values(record.mail).some(state => state === 'sending' || state === 'unknown')) console.log(`Manual delivery check needed: ${record.id}`);
  }
  console.log(`Processed ${count} pending register/delivery records. No ambiguous email sends were repeated.`);
}
