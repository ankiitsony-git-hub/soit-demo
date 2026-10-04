import { eventConfig } from "./config";
import { SheetStore, writeRequestSheet } from "./sheets";
import { sendWorkflowEmail } from "./email";
import { publishApprovedEvent } from "./publication";
import { EventWorkflow } from "@/lib/events/workflow";
import { sendUserEmail } from "@/lib/email";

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
