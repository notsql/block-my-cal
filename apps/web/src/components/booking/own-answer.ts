import type { AnswerValue, FormItem } from "@bmc/models/form-item";

// What the guest typed beside the options, where the question takes it: "" once Other is chosen
// and nothing is typed yet. Nothing marks it, so it is whatever is not an option; of several,
// it is the last.
export const ownAnswer = (
  { allowOther = false, options }: Pick<FormItem, "allowOther" | "options">,
  value: AnswerValue | undefined
): string | undefined => {
  if (!allowOther) {
    return undefined;
  }

  const picks = [value].flat();

  return picks.findLast(
    (pick): pick is string =>
      typeof pick === "string" && !options.includes(pick)
  );
};
