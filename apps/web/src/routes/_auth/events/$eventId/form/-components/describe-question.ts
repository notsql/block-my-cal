import type { FormItemView } from "@bmc/models/form-item";

import { itemPattern } from "@/components/booking/item-pattern";

import { formatName } from "./answer-format";
import { kindLabel } from "./kind-labels";

const SENTENCE_END = /[.!?…]$/u;

// A question in words, for screen readers: its row shows this in a view they skip.
export const describeQuestion = (item: FormItemView): string => {
  const { description, kind, options, required } = item;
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
