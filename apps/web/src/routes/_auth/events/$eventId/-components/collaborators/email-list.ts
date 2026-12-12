import { z } from "zod";

const SEPARATORS = /[\s,;]+/u;
const email = z.email();

// "Ada@x.com, grace@y.com\nada@x.com" -> ["ada@x.com", "grace@y.com"]
export const parseEmailList = (text: string): string[] => [
  ...new Set(
    text
      .split(SEPARATORS)
      .map((part) => part.trim().toLowerCase())
      .filter((part) => part !== "")
  ),
];

export const emailListSchema = z.string().superRefine((text, context) => {
  const emails = parseEmailList(text);
  const invalid = emails.filter((address) => !email.safeParse(address).success);

  if (emails.length === 0) {
    context.addIssue({
      code: "custom",
      message: "Enter at least one email address",
    });
    return;
  }

  if (invalid.length > 0) {
    context.addIssue({
      code: "custom",
      message: `Check these addresses: ${invalid.join(", ")}`,
    });
  }
});
