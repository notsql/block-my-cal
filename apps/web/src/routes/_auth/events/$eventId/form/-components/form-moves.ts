import type { FormItemView } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";

// Where moves land, worked out as the server does (moveBlock in the API's form service), so a
// move can show before the server answers.

const isSection = (item: FormItemView | undefined): boolean =>
  item?.kind === FormItemKind.Section;

// Where the block that `from` falls in ends: at the next section from there on, or the end.
const blockEnd = (items: FormItemView[], from: number): number => {
  const next = items.findIndex(
    (item, index) => index >= from && isSection(item)
  );

  return next === -1 ? items.length : next;
};

// The list with one item, or a section and its questions, moved after another; null is the
// start. A section lands after the whole block that `afterId` is in.
export const applyMove = (
  items: FormItemView[],
  itemId: string,
  afterId: string | null
): FormItemView[] => {
  const index = items.findIndex(({ id }) => id === itemId);
  const moved = items[index];

  if (moved === undefined) {
    return items;
  }

  const block = items.slice(
    index,
    isSection(moved) ? blockEnd(items, index + 1) : index + 1
  );
  const others = items.filter((item) => !block.includes(item));
  const before = others.findIndex(({ id }) => id === afterId);

  // After itself, or after something no longer there.
  if (afterId !== null && before === -1) {
    return items;
  }

  const after = before + 1;

  return others.toSpliced(
    isSection(moved) ? blockEnd(others, after) : after,
    0,
    ...block
  );
};

export interface Move {
  afterId: string | null;
}

// One place up, into the block above if need be. A section goes above the one before it, and
// never above the guest's details.
export const moveUp = (items: FormItemView[], itemId: string): Move | null => {
  const index = items.findIndex(({ id }) => id === itemId);

  if (index < 1) {
    return null;
  }

  if (!isSection(items[index])) {
    return { afterId: items[index - 2]?.id ?? null };
  }

  const previous = items.slice(0, index).findLastIndex(isSection);

  return previous === -1 ? null : { afterId: items[previous - 1]?.id ?? null };
};

export const moveDown = (
  items: FormItemView[],
  itemId: string
): Move | null => {
  const index = items.findIndex(({ id }) => id === itemId);

  if (index === -1) {
    return null;
  }

  const next =
    items[isSection(items[index]) ? blockEnd(items, index + 1) : index + 1];

  return next === undefined ? null : { afterId: next.id };
};
