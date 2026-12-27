import { MAX_FORM_MESSAGE_LENGTH } from "@bmc/models/event";
import type { FormItemSettings } from "@bmc/models/form-item";
import {
  FormItemKind,
  MAX_DESCRIPTION_LENGTH,
  MAX_LABEL_LENGTH,
} from "@bmc/models/form-item";

import type { AnswerKind } from "./answer-kind";
import { answerKind, googleChoiceKind, UNSUPPORTED } from "./answer-kind";
import { fitText } from "./fit-text";
import type { GoogleGrid, GoogleItem } from "./google-schema";
import { googleFormSchema } from "./google-schema";

const UNTITLED_QUESTION = "Untitled question";

export interface SkippedItem {
  label: string;
  reason: string;
}

export interface ImportedForm {
  items: FormItemSettings[];
  // The form's description, empty when it has none.
  message: string;
  skipped: SkippedItem[];
  title: string;
}

type Imported = Pick<ImportedForm, "items" | "skipped">;

// Google will not let this token read the form.
export class FormAccessError extends Error {}

const skip = ({ title }: GoogleItem, reason: string): Imported => ({
  items: [],
  skipped: [
    { label: fitText(title, MAX_LABEL_LENGTH) || "Untitled item", reason },
  ],
});

const question = (
  item: GoogleItem,
  answer: AnswerKind,
  rows: { label: string; required: boolean }[]
): Imported => {
  if ("reason" in answer) {
    return skip(item, answer.reason);
  }

  return {
    items: rows.map(({ label, required }) => ({
      kind: answer.kind,
      label: fitText(label, MAX_LABEL_LENGTH) || UNTITLED_QUESTION,
      description: fitText(item.description, MAX_DESCRIPTION_LENGTH),
      options: answer.options,
      pattern: "",
      required,
    })),
    skipped: [],
  };
};

// A question for each row, all with the columns as their options.
const gridQuestions = (
  item: GoogleItem,
  { grid, questions }: GoogleGrid
): Imported => {
  const title = item.title.trim();

  return question(
    item,
    grid ? googleChoiceKind(grid.columns) : UNSUPPORTED,
    questions.map(({ required, rowQuestion }) => {
      const row = rowQuestion?.title.trim() || UNTITLED_QUESTION;

      return { label: title === "" ? row : `${title}: ${row}`, required };
    })
  );
};

const section = ({ description, title }: GoogleItem): Imported => ({
  items: [
    {
      kind: FormItemKind.Section,
      label: fitText(title, MAX_LABEL_LENGTH) || "Untitled section",
      description: fitText(description, MAX_DESCRIPTION_LENGTH),
      options: [],
      pattern: "",
      required: false,
    },
  ],
  skipped: [],
});

const importItem = (item: GoogleItem): Imported => {
  if (item.questionItem?.question) {
    const asked = item.questionItem.question;

    return question(item, answerKind(asked), [
      { label: item.title, required: asked.required },
    ]);
  }

  if (item.questionGroupItem) {
    return gridQuestions(item, item.questionGroupItem);
  }

  if (item.pageBreakItem) {
    return section(item);
  }

  if (item.imageItem) {
    return skip(item, "Images aren't supported");
  }

  if (item.videoItem) {
    return skip(item, "Videos aren't supported");
  }

  if (item.textItem) {
    return skip(item, "Text blocks aren't supported");
  }

  return question(item, UNSUPPORTED, []);
};

// Takes the Forms API's JSON, and throws when it isn't a form.
export const toImportedForm = (form: unknown): ImportedForm => {
  const { info, items } = googleFormSchema.parse(form);
  const imported = items.map(importItem);
  const title = info?.title.trim() || info?.documentTitle.trim();

  return {
    items: imported.flatMap((item) => item.items),
    message: fitText(info?.description ?? "", MAX_FORM_MESSAGE_LENGTH),
    skipped: imported.flatMap((item) => item.skipped),
    title: fitText(title || "Imported questions", MAX_LABEL_LENGTH),
  };
};

export const readGoogleForm = async (
  formId: string,
  token: string
): Promise<ImportedForm> => {
  const response = await fetch(
    `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (response.status === 401 || response.status === 403) {
    throw new FormAccessError("Google refused access to the form");
  }

  if (!response.ok) {
    throw new Error(`Google answered ${response.status} for the form`);
  }

  return toImportedForm(await response.json());
};
