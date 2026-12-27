import { MAX_FORM_MESSAGE_LENGTH } from "@bmc/models/event";
import { FormItemKind, MAX_LABEL_LENGTH } from "@bmc/models/form-item";
import type { ImportedForm } from "@bmc/models/imported-form";
import { fitText } from "@bmc/models/imported-form";

import { choiceOf } from "../form-import/answer-kind";
import type { ImportedItems } from "../form-import/imported-items";
import {
  joinItems,
  questionItems,
  rowLabel,
  sectionItems,
} from "../form-import/imported-items";
import { answerKind } from "./answer-kind";
import type { MicrosoftQuestion } from "./schema";
import { microsoftFormSchema } from "./schema";

const SECTION = "Question.ColumnGroup";
const MATRIX = "Question.MatrixChoiceGroup";
const MATRIX_ROW = "Question.MatrixChoice";

const byOrder = (a: { order: number }, b: { order: number }): number =>
  a.order - b.order;

const isBlankSection = ({
  subtitle,
  title,
  type,
}: MicrosoftQuestion): boolean =>
  type === SECTION && title.trim() === "" && subtitle.trim() === "";

const headingOf = ({ subtitle, title }: MicrosoftQuestion) => ({
  description: subtitle,
  title,
});

// A question for each row, all with the matrix's choices as their options.
const matrixQuestions = (
  matrix: MicrosoftQuestion,
  rows: MicrosoftQuestion[]
): ImportedItems => {
  const options = matrix.choices
    .toSorted(byOrder)
    .map(({ displayText }) => displayText);

  return questionItems(
    {
      description: matrix.subtitle,
      title: matrix.title.trim() || (rows[0]?.title ?? ""),
    },
    choiceOf(FormItemKind.SingleChoice, options),
    rows.map((row) => ({
      label: rowLabel(matrix.title, row.title),
      required: matrix.required || row.required,
    }))
  );
};

// Takes the JSON behind a form's page, and throws when it isn't a form.
export const toImportedForm = (body: unknown): ImportedForm => {
  const form = microsoftFormSchema.parse(body);
  const sorted = [...form.questions, ...form.descriptiveQuestions].toSorted(
    byOrder
  );

  const rowsOf = new Map<string | null, MicrosoftQuestion[]>();
  for (const { id, type } of sorted) {
    if (type === MATRIX && id !== null) {
      rowsOf.set(id, []);
    }
  }
  // Rows go where their matrix is, and a matrix without any gives nothing.
  const placed = sorted
    .filter((entry) => {
      const rows =
        entry.type === MATRIX_ROW ? rowsOf.get(entry.groupId) : undefined;
      rows?.push(entry);

      return rows === undefined;
    })
    .filter(({ id, type }) => type !== MATRIX || rowsOf.get(id)?.length);
  const start = placed.findIndex((entry) => !isBlankSection(entry));

  const imported = (start === -1 ? [] : placed.slice(start)).map((entry) => {
    if (entry.type === SECTION) {
      return sectionItems(headingOf(entry));
    }

    if (entry.type === MATRIX) {
      return matrixQuestions(entry, rowsOf.get(entry.id) ?? []);
    }

    return questionItems(headingOf(entry), answerKind(entry), [
      { label: entry.title, required: entry.required },
    ]);
  });

  return {
    ...joinItems(imported),
    message: fitText(form.description, MAX_FORM_MESSAGE_LENGTH),
    title: fitText(form.title ?? "", MAX_LABEL_LENGTH) || "Imported questions",
  };
};
