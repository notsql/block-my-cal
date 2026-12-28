import { z } from "zod";

import type { AuthFailure } from "@/lib/auth-answer";
import { authErrorMessage } from "@/lib/auth-answer";

export const CODE_LENGTH = 6;
export const ONLY_DIGITS = String.raw`^\d+$`;

const SIX_DIGITS = /^\d{6}$/u;

// A pasted code can bring spaces with it.
export const withoutSpaces = (code: string): string =>
  code.replaceAll(/\s/gu, "");

export const codeSchema = z.object({
  code: z
    .string()
    .refine(
      (code) => SIX_DIGITS.test(withoutSpaces(code)),
      "Enter the 6-digit code"
    ),
});

const CODE_MESSAGES = new Map([
  ["INVALID_OTP", "That code isn't right. Check it and try again."],
  ["OTP_EXPIRED", "That code has expired. Send a new one."],
  ["TOO_MANY_ATTEMPTS", "Too many wrong codes. Send a new one."],
]);

export const codeErrorMessage = (error: AuthFailure): string =>
  CODE_MESSAGES.get(error.code ?? "") ?? authErrorMessage(error);
