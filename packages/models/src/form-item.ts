import { z } from "zod";

import { isAnswerPattern, patternProblem } from "./answer-pattern";

// One entry in an event's form: a question, or a section heading for the questions after it.
export const FormItemKind = {
  Section: "section",
  ShortText: "short_text",
  LongText: "long_text",
  SingleChoice: "single_choice",
  MultiChoice: "multi_choice",
  YesNo: "yes_no",
} as const;
export type FormItemKind = (typeof FormItemKind)[keyof typeof FormItemKind];

export interface FormItem {
  // Whether guests can give an answer of their own beside the options. Only for the choice
  // kinds. Optional, as an older server does not send it.
  allowOther?: boolean;
  // Empty when unset.
  description: string;
  id: string;
  kind: FormItemKind;
  // The question, or a section's title.
  label: string;
  // Only the choice kinds have any.
  options: string[];
  // The regex a short answer must match. Empty when unset.
  pattern: string;
  // What guests see when their answer does not match. Empty for the usual message.
  patternMessage: string;
  required: boolean;
}

// What organisers and hosts see of an item.
export interface FormItemView extends FormItem {
  // How many guests have answered it; 0 for a section.
  answerCount: number;
}

export type AnswerValue = string | string[] | boolean;

export interface FormAnswer {
  itemId: string;
  value: AnswerValue;
}

// One question with what a guest answered, for organisers and hosts.
export interface GuestAnswer {
  itemId: string;
  kind: FormItemKind;
  label: string;
  // Null when they left it unanswered.
  value: AnswerValue | null;
}

// The longest answers, once trimmed.
export const MAX_SHORT_TEXT_LENGTH = 500;
export const MAX_LONG_TEXT_LENGTH = 5000;

export const MAX_LABEL_LENGTH = 500;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_OPTION_LENGTH = 200;
export const MAX_OPTIONS = 100;
export const MAX_PATTERN_MESSAGE_LENGTH = 200;

const CHOICE_KINDS: FormItemKind[] = [
  FormItemKind.SingleChoice,
  FormItemKind.MultiChoice,
];

export const formItemSchema = z
  .object({
    kind: z.enum(FormItemKind),
    label: z
      .string()
      .trim()
      .min(1, "Enter a question or title")
      .max(
        MAX_LABEL_LENGTH,
        `Keep this under ${MAX_LABEL_LENGTH + 1} characters`
      ),
    description: z
      .string()
      .trim()
      .max(
        MAX_DESCRIPTION_LENGTH,
        `Keep the description under ${MAX_DESCRIPTION_LENGTH + 1} characters`
      )
      .default(""),
    options: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Enter an option")
          .max(
            MAX_OPTION_LENGTH,
            `Keep each option under ${MAX_OPTION_LENGTH + 1} characters`
          )
      )
      .max(MAX_OPTIONS, `Add at most ${MAX_OPTIONS} options`)
      .refine(
        (options) => new Set(options).size === options.length,
        "Each option must be different"
      )
      .default([]),
    pattern: z
      .string()
      .superRefine((pattern, context) => {
        if (pattern === "" || isAnswerPattern(pattern)) {
          return;
        }

        context.addIssue({
          code: "custom",
          message: patternProblem(pattern) ?? "Choose an answer format",
        });
      })
      .default(""),
    patternMessage: z
      .string()
      .trim()
      .max(
        MAX_PATTERN_MESSAGE_LENGTH,
        `Keep the message under ${MAX_PATTERN_MESSAGE_LENGTH + 1} characters`
      )
      .default(""),
    allowOther: z.boolean().default(false),
    required: z.boolean().default(false),
  })
  .refine(
    ({ kind, options }) => !CHOICE_KINDS.includes(kind) || options.length > 0,
    { message: "Add at least one option", path: ["options"] }
  )
  .refine(
    ({ kind, options }) => CHOICE_KINDS.includes(kind) || options.length === 0,
    { message: "Only choice questions have options", path: ["options"] }
  )
  .refine(
    ({ allowOther, kind }) => CHOICE_KINDS.includes(kind) || !allowOther,
    {
      message: "Only choice questions can allow other answers",
      path: ["allowOther"],
    }
  )
  .refine(
    ({ kind, pattern }) => kind === FormItemKind.ShortText || pattern === "",
    { message: "Only short answers have a format", path: ["pattern"] }
  )
  .refine(({ kind, required }) => kind !== FormItemKind.Section || !required, {
    message: "A section cannot be required",
    path: ["required"],
  })
  .transform((item) => ({
    ...item,
    patternMessage: item.pattern === "" ? "" : item.patternMessage,
  }));

// `allowOther` is optional as on FormItem; left out, it is off.
export type FormItemSettings = Omit<
  z.infer<typeof formItemSchema>,
  "allowOther"
> &
  Pick<FormItem, "allowOther">;
