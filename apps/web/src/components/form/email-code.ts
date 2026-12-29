import { z } from "zod";

import type { AuthFailure } from "@/lib/auth-answer";
import { authErrorMessage } from "@/lib/auth-answer";

// Of a guest's booking code.
export const CODE_LENGTH = 6;
export const ONLY_DIGITS = String.raw`^\d+$`;

// Sign-in codes are moving from 6 digits to 8, so both are taken.
const FULL_CODE = /^(?:\d{6}|\d{8})$/u;

// A pasted code can bring spaces with it.
export const withoutSpaces = (code: string): string =>
  code.replaceAll(/\s/gu, "");

export const codeSchema = z.object({
  code: z
    .string()
    .refine(
      (code) => FULL_CODE.test(withoutSpaces(code)),
      "Enter the full code from the email"
    ),
});

const CODE_MESSAGES = new Map([
  ["INVALID_OTP", "That code isn't right. Check it and try again."],
  ["OTP_EXPIRED", "That code has expired. Send a new one."],
  ["TOO_MANY_ATTEMPTS", "Too many wrong codes. Send a new one."],
]);

export const codeErrorMessage = (error: AuthFailure): string =>
  CODE_MESSAGES.get(error.code ?? "") ?? authErrorMessage(error);
