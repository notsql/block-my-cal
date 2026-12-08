import type { Session } from "@bmc/auth";
import type { Database } from "@bmc/db";

export interface Context {
  db: Database;
  session: Session | null;
  // The web app's origin, for links in emails.
  webUrl: string;
}
