import { ANSWER_FORMATS, exampleFromPattern } from "@bmc/models/answer-pattern";
import type { FormItem } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";

import { itemPattern } from "./item-pattern";

type FormatLabel = (typeof ANSWER_FORMATS)[number]["label"];

// The other ready-made formats need no example.
const FORMAT_EXAMPLES: Partial<Record<FormatLabel, string>> = {
  Email: "name@example.com",
  Link: "https://example.com",
};

// What an answer held to a format looks like, for a guest's empty field.
export const answerExample = (item: FormItem): string | undefined => {
  if (item.kind !== FormItemKind.ShortText) {
    return undefined;
  }

  const pattern = itemPattern(item);
  const format = ANSWER_FORMATS.find((preset) => preset.pattern === pattern);

  if (format !== undefined) {
    return FORMAT_EXAMPLES[format.label];
  }

  const example = exampleFromPattern(pattern);

  return example === null ? undefined : `Like ${example}`;
};
