import { patternProblem } from "@bmc/models/answer-pattern";
import type { FormItemSettings } from "@bmc/models/form-item";
import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { z } from "zod";

import {
  itemPattern,
  itemPatternMessage,
} from "@/components/booking/item-pattern";

import type { FormatDraft } from "./answer-format";
import { CUSTOM, draftPattern, formatDraft } from "./answer-format";
import { isChoiceKind } from "./kind-labels";

// The pattern is edited as a format and, for a custom one, a regex.
export type ItemDraft = Omit<FormItemSettings, "pattern"> & FormatDraft;

// What the editor starts from. There is always an option to type in, should one be needed.
export const toDraft = (item: FormItemSettings): ItemDraft => ({
  kind: item.kind,
  label: item.label,
  description: item.description,
  options: item.options.length === 0 ? [""] : item.options,
  allowOther: item.allowOther ?? false,
  patternMessage: itemPatternMessage(item),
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
    patternMessage: "",
    required: false,
  });

// What would be saved: no blank options, no options, answers of the guest's own or format
// where the type has no use for them, and no message unless the format is the organiser's own.
export const draftToSettings = ({
  format,
  patternMessage,
  regex,
  ...draft
}: ItemDraft): FormItemSettings => {
  const pattern =
    draft.kind === FormItemKind.ShortText
      ? draftPattern({ format, regex })
      : "";

  return {
    ...draft,
    options: isChoiceKind(draft.kind)
      ? draft.options.map((option) => option.trim()).filter(Boolean)
      : [],
    allowOther: isChoiceKind(draft.kind) && draft.allowOther,
    pattern,
    patternMessage:
      formatDraft(pattern).format === CUSTOM ? patternMessage : "",
  };
};

// The API's own rules, and that a custom format has a regex. An option's problem is said of
// the options as a whole, because the blank ones dropped on the way would shift its place.
export const draftSchema = z
  .custom<ItemDraft>()
  .superRefine((draft, context) => {
    const { error } = formItemSchema.safeParse(draftToSettings(draft));

    for (const { message, path } of error?.issues ?? []) {
      context.addIssue({
        code: "custom",
        message,
        path: path[0] === "pattern" ? ["regex"] : path.slice(0, 1),
      });
    }

    if (
      draft.kind === FormItemKind.ShortText &&
      draft.format === CUSTOM &&
      draft.regex === ""
    ) {
      context.addIssue({
        code: "custom",
        message: patternProblem(draft.regex) ?? "",
        path: ["regex"],
      });
    }
  });
