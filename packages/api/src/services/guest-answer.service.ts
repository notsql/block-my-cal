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
import type { GuestFilter } from "./guest.service";
import { findEventGuest, guestNotFound, notDraft } from "./guest.service";

const MODULE = "guestAnswer";

// Text is trimmed; so are the picks where one of them may be the guest's own text.
const trimmed = (item: FormItem, value: AnswerValue): AnswerValue => {
  if (typeof value === "string") {
    return value.trim();
  }

  return Array.isArray(value) && item.allowOther
    ? value.map((pick) => pick.trim())
    : value;
};

const trimmedText = (value: string | boolean): string | boolean =>
  typeof value === "string" ? value.trim() : value;

// A blank answer is the same as none; `false` is an answer.
const isBlank = (value: AnswerValue | undefined): boolean =>
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

const isOption = (item: FormItem, pick: string): boolean =>
  item.options.includes(pick);

// The guest's own answer to a question that takes one. Nothing marks it as such.
const isOther = (item: FormItem, pick: string): boolean =>
  item.allowOther && pick !== "" && pick.length <= MAX_SHORT_TEXT_LENGTH;

const areValidPicks = (item: FormItem, picks: string[]): boolean => {
  const others = picks.filter((pick) => !isOption(item, pick));

  return (
    new Set(picks).size === picks.length &&
    others.length <= 1 &&
    others.every((pick) => isOther(item, pick))
  );
};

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
      return (
        typeof value === "string" &&
        (isOption(item, value) || isOther(item, value))
      );
    case FormItemKind.MultiChoice:
      return Array.isArray(value) && areValidPicks(item, value);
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
  const given = new Map(answers.map(({ itemId, value }) => [itemId, value]));
  const kept: FormAnswer[] = [];

  for (const item of form) {
    const raw = given.get(item.id);
    const value = raw === undefined ? undefined : trimmed(item, raw);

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

const replaceAnswers = async (
  db: Database,
  guestId: string,
  answers: FormAnswer[]
): Promise<void> => {
  await db.delete(guestAnswer).where(eq(guestAnswer.guestId, guestId));

  if (answers.length === 0) {
    return;
  }

  await db
    .insert(guestAnswer)
    .values(answers.map((answer) => ({ ...answer, guestId })));
};

// Replaces the guest's whole set. Call it under the event's lock, inside the transaction that
// stores their choices, so the form cannot change between the check and the write.
export const saveAnswers = async (
  db: Database,
  request: { answers: FormAnswer[]; eventId: string; guestId: string }
): Promise<void> => {
  const { eventId, guestId } = request;
  const form = await listForm(db, eventId);

  await replaceAnswers(db, guestId, checkAnswers(form, request.answers));
};

// Text without the spaces around it, and picks in no particular order.
const comparable = (value: AnswerValue): string =>
  JSON.stringify(
    Array.isArray(value)
      ? value.map((pick) => pick.trim()).sort()
      : trimmedText(value)
  );

// Whether these are the answers the guest already has. They are not checked against the form,
// which may ask for more now; one to a question it no longer has is ignored, as when saving.
export const hasSameAnswers = async (
  db: Database,
  request: { answers: FormAnswer[]; eventId: string; guestId: string }
): Promise<boolean> => {
  const [form, stored] = await Promise.all([
    listForm(db, request.eventId),
    db.query.guestAnswer.findMany({
      where: { guestId: request.guestId },
      columns: { itemId: true, value: true },
    }),
  ]);
  const onForm = new Set(form.map(({ id }) => id));
  const given = new Map(
    request.answers
      .filter(
        ({ itemId, value }) =>
          onForm.has(itemId) &&
          !isBlank(Array.isArray(value) ? value : trimmedText(value))
      )
      .map(({ itemId, value }) => [itemId, comparable(value)])
  );

  return (
    given.size === stored.length &&
    stored.every(({ itemId, value }) => given.get(itemId) === comparable(value))
  );
};

// As saveAnswers, but for a draft: unfinished and invalid answers are stored as given.
export const saveDraftAnswers = async (
  db: Database,
  request: { answers: FormAnswer[]; eventId: string; guestId: string }
): Promise<void> => {
  const form = await listForm(db, request.eventId);
  const given = new Map(
    request.answers.map((answer) => [answer.itemId, answer])
  );
  const answers = form
    .filter(({ kind }) => kind !== FormItemKind.Section)
    .flatMap(({ id }) => given.get(id) ?? []);

  await replaceAnswers(db, request.guestId, answers);
};

// What each of the event's guests answered, by guest ID and then question ID.
export const listEventAnswers = async (
  db: Database,
  eventId: string
): Promise<Map<string, Map<string, AnswerValue>>> => {
  const rows = await db.query.guestAnswer.findMany({
    where: { guest: { eventId, ...notDraft } },
    columns: { guestId: true, itemId: true, value: true },
  });
  const byGuest = new Map<string, Map<string, AnswerValue>>();

  for (const { guestId, itemId, value } of rows) {
    const answers = byGuest.get(guestId) ?? new Map<string, AnswerValue>();
    answers.set(itemId, value);
    byGuest.set(guestId, answers);
  }

  return byGuest;
};

// Every question on the form with what the guest answered.
export const listGuestAnswers = async (
  db: Database,
  eventId: string,
  guestId: string,
  filter: GuestFilter = {}
): Promise<GuestAnswer[]> => {
  const [found, form, answers] = await Promise.all([
    findEventGuest(db, eventId, guestId, filter),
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
