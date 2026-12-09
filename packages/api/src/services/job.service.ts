import type { Database } from "@bmc/db";
import { job } from "@bmc/db/schema/job";
import { JobKind } from "@bmc/models/job";

import type { Email } from "../emails/email";

// Called inside the transaction that needs the email, so the change and its email commit together.
export const enqueueEmail = async (
  db: Database,
  email: Email
): Promise<void> => {
  await db.insert(job).values({ kind: JobKind.EmailSend, payload: email });
};

// One insert, so the emails queue in the order given.
export const enqueueEmails = async (
  db: Database,
  emails: Email[]
): Promise<void> => {
  if (emails.length === 0) {
    return;
  }

  await db
    .insert(job)
    .values(emails.map((payload) => ({ kind: JobKind.EmailSend, payload })));
};
