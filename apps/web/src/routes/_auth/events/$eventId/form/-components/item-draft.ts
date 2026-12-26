import type { FormItemSettings } from "@bmc/models/form-item";
import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { z } from "zod";

import { isChoiceKind } from "./kind-labels";

// What the editor starts from. There is always an option to type in, should one be needed.
export const toDraft = (item: FormItemSettings): FormItemSettings => ({
  kind: item.kind,
  label: item.label,
  description: item.description,
  options: item.options.length === 0 ? [""] : item.options,
  required: item.required,
});

export const emptyDraft = (isSection: boolean): FormItemSettings =>
  toDraft({
    kind: isSection ? FormItemKind.Section : FormItemKind.ShortText,
    label: "",
    description: "",
    options: [],
    required: false,
  });

// What would be saved: no blank options, and none at all where the type has no use for them.
export const draftToSettings = (draft: FormItemSettings): FormItemSettings => ({
  ...draft,
  options: isChoiceKind(draft.kind)
    ? draft.options.map((option) => option.trim()).filter(Boolean)
    : [],
});

// The API's own rules. An option's problem is said of the options as a whole, because the
// blank ones dropped on the way would shift its place.
export const draftSchema = z
  .custom<FormItemSettings>()
  .superRefine((draft, context) => {
    const { error } = formItemSchema.safeParse(draftToSettings(draft));

    for (const { message, path } of error?.issues ?? []) {
      context.addIssue({ code: "custom", message, path: path.slice(0, 1) });
    }
  });
