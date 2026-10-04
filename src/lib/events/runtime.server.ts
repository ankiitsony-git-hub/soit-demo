import { eventConfig } from "./config.server";
import { SheetStore, writeRequestSheet } from "./sheets.server";
import { sendWorkflowEmail } from "./email.server";
import { publishApprovedEvent } from "./publication.server";
import { EventWorkflow } from "./workflow";
import { sendUserEmail } from "../email";

export function eventRuntime() {
  const config = eventConfig();
  const workflow = new EventWorkflow(new SheetStore(config.sheet), config, {
    publish: publishApprovedEvent,
    writeSheet: record => writeRequestSheet(config.sheet, record),
    send: (record, purpose, url, recipient) => sendWorkflowEmail(record, purpose, url, config.from, recipient ?? config.reviewer),
    notifyUser: async (record, type) => {
      await sendUserEmail({
        name: record.event.name,
        email: record.event.email,
        type,
        title: record.event.title,
        requestId: record.id,
      });
    },
  });
  return { config, workflow };
}

