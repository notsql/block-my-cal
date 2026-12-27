import type { FormItemView } from "@bmc/models/form-item";

import { itemPattern } from "@/components/booking/item-pattern";

import { formatName } from "./answer-format";
import { kindLabel } from "./kind-labels";
import { shownOptions } from "./shown-options";

const SENTENCE_END = /[.!?…]$/u;

// The type of answer, for a question's empty field.
export const answerPlaceholder = (item: FormItemView): string | undefined => {
  const format = formatName(itemPattern(item));

  return format === ""
    ? kindLabel(item.kind)
    : `${format.charAt(0).toUpperCase()}${format.slice(1)}`;
};

// A question in words, for screen readers: its row shows this in a view they skip.
export const describeQuestion = (item: FormItemView): string => {
  const { description, kind, required } = item;
  const options = shownOptions(item);
  const basics = [
    kindLabel(kind),
    formatName(itemPattern(item)),
    required ? "required" : "optional",
  ];
  const parts = [
    basics.filter(Boolean).join(", "),
    description.trim(),
    options.length === 0 ? "" : `Options: ${options.join(", ")}`,
  ].filter(Boolean);

  return parts
    .map((part, index) =>
      index === parts.length - 1 || SENTENCE_END.test(part) ? part : `${part}.`
    )
    .join(" ");
};
