import type { FormItem } from "@bmc/models/form-item";

// The API is deployed separately, and an older one sends items without a pattern.
export const itemPattern = ({
  pattern = "",
}: Partial<Pick<FormItem, "pattern">>): string => pattern;
