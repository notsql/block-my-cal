import type { FormItem } from "@bmc/models/form-item";

// The options guests see, with the one for an answer of their own.
export const shownOptions = ({ allowOther, options }: FormItem): string[] =>
  allowOther ? [...options, "Other"] : options;
