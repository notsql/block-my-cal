import type { Database } from "@bmc/db";
import type { FormItemKind, FormItemView } from "@bmc/models/form-item";
import { call } from "@orpc/server";

import { appRouter } from "../../src/router";
import type { TestUser } from "./db";
import { contextFor } from "./db";

export interface NewItem {
  // Left out to add at the end; null for the very start.
  afterId?: string | null;
  allowOther?: boolean;
  description?: string;
  kind?: FormItemKind;
  label?: string;
  options?: string[];
  pattern?: string;
  patternMessage?: string;
  required?: boolean;
}

// Adds to an event's form as one of its members; a short text question unless told otherwise.
export const addItem = async (
  db: Database,
  member: TestUser,
  eventId: string,
  item: NewItem = {}
): Promise<FormItemView> =>
  await call(
    appRouter.form.create,
    { eventId, kind: "short_text", label: "Question", ...item },
    { context: contextFor(db, member) }
  );

export const getForm = async (
  db: Database,
  member: TestUser,
  eventId: string
): Promise<FormItemView[]> =>
  await call(
    appRouter.form.get,
    { eventId },
    { context: contextFor(db, member) }
  );
