import type { FormItemSettings } from "@bmc/models/form-item";
import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { z } from "zod";

import { itemPattern } from "@/components/booking/item-pattern";

import type { FormatDraft } from "./answer-format";
import { draftPattern, formatDraft } from "./answer-format";
import { isChoiceKind } from "./kind-labels";

const BAD_EXAMPLE =
  "Enter an example using letters, digits, spaces and - / . _ #";

// The pattern is edited as a format and, for a custom one, an example.
export type ItemDraft = Omit<FormItemSettings, "pattern"> & FormatDraft;

// What the editor starts from. There is always an option to type in, should one be needed.
export const toDraft = (item: FormItemSettings): ItemDraft => ({
  kind: item.kind,
  label: item.label,
  description: item.description,
  options: item.options.length === 0 ? [""] : item.options,
  required: item.required,
  ...formatDraft(itemPattern(item)),
});

export const emptyDraft = (isSection: boolean): ItemDraft =>
  toDraft({
    kind: isSection ? FormItemKind.Section : FormItemKind.ShortText,
    label: "",
    description: "",
    options: [],
    pattern: "",
    required: false,
  });

// What would be saved: no blank options, and no options or format where the type has no use
// for them.
export const draftToSettings = ({
  example,
  format,
  ...draft
}: ItemDraft): FormItemSettings => ({
  ...draft,
  options: isChoiceKind(draft.kind)
    ? draft.options.map((option) => option.trim()).filter(Boolean)
    : [],
  pattern:
    draft.kind === FormItemKind.ShortText
      ? (draftPattern({ example, format }) ?? "")
      : "",
});

// The API's own rules, and that a custom format has an example. An option's problem is said
// of the options as a whole, because the blank ones dropped on the way would shift its place.
export const draftSchema = z
  .custom<ItemDraft>()
  .superRefine((draft, context) => {
    const { error } = formItemSchema.safeParse(draftToSettings(draft));

    for (const { message, path } of error?.issues ?? []) {
      context.addIssue({ code: "custom", message, path: path.slice(0, 1) });
    }

    if (draft.kind === FormItemKind.ShortText && draftPattern(draft) === null) {
      context.addIssue({
        code: "custom",
        message: BAD_EXAMPLE,
        path: ["example"],
      });
    }
  });
