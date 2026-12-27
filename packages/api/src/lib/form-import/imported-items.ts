import {
  FormItemKind,
  MAX_DESCRIPTION_LENGTH,
  MAX_LABEL_LENGTH,
} from "@bmc/models/form-item";
import type { ImportedForm } from "@bmc/models/imported-form";
import { fitText } from "@bmc/models/imported-form";

import type { AnswerKind } from "./answer-kind";

const UNTITLED_QUESTION = "Untitled question";

export type ImportedItems = Pick<ImportedForm, "items" | "skipped">;

interface Heading {
  description: string;
  title: string;
}

export const joinItems = (parts: ImportedItems[]): ImportedItems => ({
  items: parts.flatMap(({ items }) => items),
  skipped: parts.flatMap(({ skipped }) => skipped),
});

// What a grid's row is called once it is a question of its own.
export const rowLabel = (title: string, row: string): string => {
  const label = row.trim() || UNTITLED_QUESTION;

  return title.trim() === "" ? label : `${title.trim()}: ${label}`;
};

// A question for each row, all answered the same way.
export const questionItems = (
  { description, title }: Heading,
  answer: AnswerKind,
  rows: { label: string; required: boolean }[]
): ImportedItems => {
  if ("reason" in answer) {
    return {
      items: [],
      skipped: [
        {
          label: fitText(title, MAX_LABEL_LENGTH) || "Untitled item",
          reason: answer.reason,
        },
      ],
    };
  }

  return {
    items: rows.map(({ label, required }) => ({
      kind: answer.kind,
      label: fitText(label, MAX_LABEL_LENGTH) || UNTITLED_QUESTION,
      description: fitText(description, MAX_DESCRIPTION_LENGTH),
      options: answer.options,
      allowOther: answer.allowOther ?? false,
      pattern: answer.pattern ?? "",
      patternMessage: "",
      required,
    })),
    skipped: [],
  };
};

export const sectionItems = ({
  description,
  title,
}: Heading): ImportedItems => ({
  items: [
    {
      kind: FormItemKind.Section,
      label: fitText(title, MAX_LABEL_LENGTH) || "Untitled section",
      description: fitText(description, MAX_DESCRIPTION_LENGTH),
      options: [],
      allowOther: false,
      pattern: "",
      patternMessage: "",
      required: false,
    },
  ],
  skipped: [],
});
