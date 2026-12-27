import type { FormItem } from "@bmc/models/form-item";

// The API is deployed separately, and an older one sends items without a pattern or a message.
export const itemPattern = ({
  pattern = "",
}: Partial<Pick<FormItem, "pattern">>): string => pattern;

export const itemPatternMessage = ({
  patternMessage = "",
}: Partial<Pick<FormItem, "patternMessage">>): string => patternMessage;
