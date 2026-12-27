import type { Database } from "@bmc/db";
import { formItem } from "@bmc/db/schema/form-item";
import { guest } from "@bmc/db/schema/guest";
import { guestAnswer } from "@bmc/db/schema/guest-answer";
import type { FormItemSettings, FormItemView } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import { GuestStatus } from "@bmc/models/guest";
import type { AnyColumn } from "drizzle-orm";
import { and, eq, gte, inArray, sql } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { lockEvent, setFormMessage } from "./event.service";

// An event's form: one ordered list of questions and the sections that head them.
const MODULE = "form";

const itemNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Question not found");

type PlacedItem = FormItemView & { position: number };

const toView = ({ position: _position, ...view }: PlacedItem): FormItemView =>
  view;

const findItems = async (
  db: Database,
  eventId: string
): Promise<PlacedItem[]> =>
  await db.query.formItem.findMany({
    where: { eventId },
    columns: {
      id: true,
      kind: true,
      label: true,
      description: true,
      options: true,
      allowOther: true,
      pattern: true,
      patternMessage: true,
      required: true,
      position: true,
    },
    extras: {
      answerCount: (t: { id: AnyColumn }) =>
        sql<number>`(select count(*)::int from ${guestAnswer} inner join ${guest} on ${guest.id} = ${guestAnswer.guestId} where ${guestAnswer.itemId} = ${t.id} and ${guest.status} <> ${GuestStatus.Draft})`,
    },
    orderBy: { position: "asc", id: "asc" },
  });

export const listForm = async (
  db: Database,
  eventId: string
): Promise<FormItemView[]> => (await findItems(db, eventId)).map(toView);

// Every change starts here: the lock makes changes to one event's form take turns, and keeps
// them apart from guests answering it. The read is sent behind the lock on the same
// connection, so it runs once it is held.
const lockForm = async (
  db: Database,
  eventId: string
): Promise<PlacedItem[]> => {
  const [, items] = await Promise.all([
    lockEvent(db, eventId),
    findItems(db, eventId),
  ]);

  return items;
};

const findIndexOf = (items: PlacedItem[], itemId: string): number => {
  const index = items.findIndex(({ id }) => id === itemId);

  if (index === -1) {
    throw itemNotFound();
  }

  return index;
};

// Where the block that `from` falls in ends: at the next section from there on, or the end.
const blockEnd = (items: PlacedItem[], from: number): number => {
  const next = items.findIndex(
    ({ kind }, index) => index >= from && kind === FormItemKind.Section
  );

  return next === -1 ? items.length : next;
};

// What moves or goes with the item: itself and, for a section, the questions in it.
const blockAt = (items: PlacedItem[], index: number): PlacedItem[] => {
  const end =
    items[index]?.kind === FormItemKind.Section
      ? blockEnd(items, index + 1)
      : index + 1;

  return items.slice(index, end);
};

// The position after an item, at the very start for null, or at the end when left out.
const positionAfter = (
  items: PlacedItem[],
  afterId: string | null | undefined
): number => {
  if (afterId === null) {
    return 0;
  }

  const before =
    afterId === undefined ? items.at(-1) : items[findIndexOf(items, afterId)];

  return before ? before.position + 1 : 0;
};

export const createFormItem = async (
  db: Database,
  created: {
    afterId?: string | null;
    eventId: string;
    settings: FormItemSettings;
  }
): Promise<FormItemView> =>
  await db.transaction(async (tx) => {
    const { eventId } = created;
    const items = await lockForm(tx, eventId);
    const position = positionAfter(items, created.afterId);

    // Sent together, in this order: room is made before the item takes its place.
    const [, [row]] = await Promise.all([
      tx
        .update(formItem)
        .set({ position: sql`${formItem.position} + 1` })
        .where(
          and(eq(formItem.eventId, eventId), gte(formItem.position, position))
        ),
      tx
        .insert(formItem)
        .values({ ...created.settings, eventId, position })
        .returning({ id: formItem.id }),
    ]);

    if (!row) {
      throw new Error(`[${MODULE}] Item insert returned no row`);
    }

    return { ...created.settings, id: row.id, answerCount: 0 };
  });

const sectionTitled = (label: string): FormItemSettings => ({
  kind: FormItemKind.Section,
  label,
  description: "",
  options: [],
  allowOther: false,
  pattern: "",
  patternMessage: "",
  required: false,
});

// Adds the items at the end. Where the form has sections, they get one of their own unless
// they bring it, so they don't fall into the last one there. A message replaces the event's.
export const importFormItems = async (
  db: Database,
  imported: {
    eventId: string;
    items: FormItemSettings[];
    message?: string;
    title: string;
  }
): Promise<FormItemView[]> =>
  await db.transaction(async (tx) => {
    const { eventId, items, message, title } = imported;
    const current = await lockForm(tx, eventId);

    if (message !== undefined) {
      await setFormMessage(tx, { eventId, message });
    }

    if (items.length === 0) {
      return [];
    }

    const start = positionAfter(current, undefined);
    const needsSection =
      items[0]?.kind !== FormItemKind.Section &&
      current.some(({ kind }) => kind === FormItemKind.Section);
    const added = needsSection ? [sectionTitled(title), ...items] : items;

    await tx.insert(formItem).values(
      added.map((settings, index) => ({
        ...settings,
        eventId,
        position: start + index,
      }))
    );

    return (await findItems(tx, eventId)).slice(-added.length).map(toView);
  });

export const updateFormItem = async (
  db: Database,
  change: { eventId: string; itemId: string; settings: FormItemSettings }
): Promise<FormItemView> =>
  await db.transaction(async (tx) => {
    const { itemId, settings } = change;
    const items = await lockForm(tx, change.eventId);
    const current = items.find(({ id }) => id === itemId);

    if (!current) {
      throw itemNotFound();
    }

    const wasSection = current.kind === FormItemKind.Section;
    const isSection = settings.kind === FormItemKind.Section;

    if (wasSection !== isSection) {
      throw moduleError(
        MODULE,
        "BAD_REQUEST",
        "A section cannot become a question, nor a question a section"
      );
    }

    if (settings.kind !== current.kind && current.answerCount > 0) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Guests have answered this question, so its type cannot change"
      );
    }

    await tx.update(formItem).set(settings).where(eq(formItem.id, itemId));

    return { ...settings, id: itemId, answerCount: current.answerCount };
  });

// Their answers go with them.
export const removeFormItem = async (
  db: Database,
  removal: { eventId: string; itemId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    const items = await lockForm(tx, removal.eventId);
    const removed = blockAt(items, findIndexOf(items, removal.itemId));

    await tx.delete(formItem).where(
      inArray(
        formItem.id,
        removed.map(({ id }) => id)
      )
    );
  });
};

// The form with one item, or a section and its questions, moved after another. A section
// lands after the whole block that `afterId` is in, so it never splits one.
const moveBlock = (
  items: PlacedItem[],
  itemId: string,
  afterId: string | null
): PlacedItem[] => {
  const index = findIndexOf(items, itemId);
  const block = blockAt(items, index);

  if (block.some(({ id }) => id === afterId)) {
    return items;
  }

  const others = items.filter((item) => !block.includes(item));
  const after = afterId === null ? 0 : findIndexOf(others, afterId) + 1;
  const target =
    items[index]?.kind === FormItemKind.Section
      ? blockEnd(others, after)
      : after;

  return others.toSpliced(target, 0, ...block);
};

// One statement, however long the form is.
const storeOrder = async (db: Database, items: PlacedItem[]): Promise<void> => {
  const ids = JSON.stringify(items.map(({ id }) => id));

  await db
    .update(formItem)
    .set({ position: sql`placed.position` })
    .from(
      sql`jsonb_array_elements_text(${ids}::jsonb) with ordinality as placed(id, position)`
    )
    .where(eq(formItem.id, sql`placed.id`));
};

export const moveFormItem = async (
  db: Database,
  move: { afterId: string | null; eventId: string; itemId: string }
): Promise<FormItemView[]> =>
  await db.transaction(async (tx) => {
    const items = await lockForm(tx, move.eventId);
    const moved = moveBlock(items, move.itemId, move.afterId);

    await storeOrder(tx, moved);

    return moved.map(toView);
  });
