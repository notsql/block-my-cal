import type { Database } from "@bmc/db";
import { guestAnswer } from "@bmc/db/schema/guest-answer";
import { matchesPattern } from "@bmc/models/answer-pattern";
import type {
  AnswerValue,
  FormAnswer,
  FormItem,
  GuestAnswer,
} from "@bmc/models/form-item";
import {
  FormItemKind,
  MAX_LONG_TEXT_LENGTH,
  MAX_SHORT_TEXT_LENGTH,
} from "@bmc/models/form-item";
import { eq } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { listForm } from "./form.service";
import { findEventGuest, guestNotFound } from "./guest.service";

const MODULE = "guestAnswer";

const trimmed = (value: AnswerValue): AnswerValue =>
  typeof value === "string" ? value.trim() : value;

// A blank answer is the same as none; `false` is an answer.
const isBlank = (value: AnswerValue | undefined): boolean =>
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

const isValid = (item: FormItem, value: AnswerValue): boolean => {
  switch (item.kind) {
    case FormItemKind.ShortText:
      return (
        typeof value === "string" &&
        value.length <= MAX_SHORT_TEXT_LENGTH &&
        matchesPattern(item.pattern, value)
      );
    case FormItemKind.LongText:
      return typeof value === "string" && value.length <= MAX_LONG_TEXT_LENGTH;
    case FormItemKind.SingleChoice:
      return typeof value === "string" && item.options.includes(value);
    case FormItemKind.MultiChoice:
      return (
        Array.isArray(value) &&
        new Set(value).size === value.length &&
        value.every((option) => item.options.includes(option))
      );
    case FormItemKind.YesNo:
      return typeof value === "boolean";
    default:
      return false;
  }
};

// The answers to store. Those to anything that is not a question on the form are dropped: it
// may have been deleted since the guest opened it.
const checkAnswers = (
  form: FormItem[],
  answers: FormAnswer[]
): FormAnswer[] => {
  const given = new Map(
    answers.map(({ itemId, value }) => [itemId, trimmed(value)])
  );
  const kept: FormAnswer[] = [];

  for (const item of form) {
    const value = given.get(item.id);

    if (item.kind === FormItemKind.Section) {
      continue;
    }

    if (value === undefined || isBlank(value)) {
      if (item.required) {
        throw moduleError(
          MODULE,
          "BAD_REQUEST",
          "Answer the required questions"
        );
      }

      continue;
    }

    if (!isValid(item, value)) {
      throw moduleError(
        MODULE,
        "BAD_REQUEST",
        `Check your answer to "${item.label}"`
      );
    }

    kept.push({ itemId: item.id, value });
  }

  return kept;
};

// Replaces the guest's whole set. Call it under the event's lock, inside the transaction that
// stores their choices, so the form cannot change between the check and the write.
export const saveAnswers = async (
  db: Database,
  request: { answers: FormAnswer[]; eventId: string; guestId: string }
): Promise<void> => {
  const { eventId, guestId } = request;
  const form = await listForm(db, eventId);
  const answers = checkAnswers(form, request.answers);

  await db.delete(guestAnswer).where(eq(guestAnswer.guestId, guestId));

  if (answers.length === 0) {
    return;
  }

  await db
    .insert(guestAnswer)
    .values(answers.map((answer) => ({ ...answer, guestId })));
};

// Every question on the form with what the guest answered.
export const listGuestAnswers = async (
  db: Database,
  eventId: string,
  guestId: string
): Promise<GuestAnswer[]> => {
  const [found, form, answers] = await Promise.all([
    findEventGuest(db, eventId, guestId),
    listForm(db, eventId),
    db.query.guestAnswer.findMany({
      where: { guestId },
      columns: { itemId: true, value: true },
    }),
  ]);

  if (!found) {
    throw guestNotFound();
  }

  const values = new Map(answers.map(({ itemId, value }) => [itemId, value]));

  return form
    .filter(({ kind }) => kind !== FormItemKind.Section)
    .map(({ id, kind, label }) => ({
      itemId: id,
      kind,
      label,
      value: values.get(id) ?? null,
    }));
};
