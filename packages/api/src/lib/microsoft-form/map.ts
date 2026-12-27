import { MAX_FORM_MESSAGE_LENGTH } from "@bmc/models/event";
import {
  FormItemKind,
  MAX_DESCRIPTION_LENGTH,
  MAX_LABEL_LENGTH,
} from "@bmc/models/form-item";
import type { ImportedForm } from "@bmc/models/imported-form";
import { fitText } from "@bmc/models/imported-form";
import type { AnswerKind } from "./answer-kind";
import { answerKind, choiceOf } from "./answer-kind";
import type { MicrosoftQuestion } from "./schema";
import { microsoftFormSchema } from "./schema";

const SECTION = "Question.ColumnGroup";
const MATRIX = "Question.MatrixChoiceGroup";
const MATRIX_ROW = "Question.MatrixChoice";

const UNTITLED_QUESTION = "Untitled question";

type Imported = Pick<ImportedForm, "items" | "skipped">;

const byOrder = (a: { order: number }, b: { order: number }): number =>
  a.order - b.order;

const isBlankSection = ({
  subtitle,
  title,
  type,
}: MicrosoftQuestion): boolean =>
  type === SECTION && title.trim() === "" && subtitle.trim() === "";

const questions = (
  { subtitle, title }: { subtitle: string; title: string },
  answer: AnswerKind,
  rows: { label: string; required: boolean }[]
): Imported => {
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
      description: fitText(subtitle, MAX_DESCRIPTION_LENGTH),
      options: answer.options,
      pattern: "",
      required,
    })),
    skipped: [],
  };
};

const section = ({ subtitle, title }: MicrosoftQuestion): Imported => ({
  items: [
    {
      kind: FormItemKind.Section,
      label: fitText(title, MAX_LABEL_LENGTH) || "Untitled section",
      description: fitText(subtitle, MAX_DESCRIPTION_LENGTH),
      options: [],
      pattern: "",
      required: false,
    },
  ],
  skipped: [],
});

// A question for each row, all with the matrix's choices as their options.
const matrixQuestions = (
  matrix: MicrosoftQuestion,
  rows: MicrosoftQuestion[]
): Imported => {
  const title = matrix.title.trim();
  const options = matrix.choices
    .toSorted(byOrder)
    .map(({ displayText }) => displayText);

  return questions(
    { subtitle: matrix.subtitle, title: title || (rows[0]?.title ?? "") },
    choiceOf(FormItemKind.SingleChoice, options),
    rows.map((row) => {
      const label = row.title.trim() || UNTITLED_QUESTION;

      return {
        label: title === "" ? label : `${title}: ${label}`,
        required: matrix.required || row.required,
      };
    })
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
      return section(entry);
    }

    if (entry.type === MATRIX) {
      return matrixQuestions(entry, rowsOf.get(entry.id) ?? []);
    }

    return questions(entry, answerKind(entry), [
      { label: entry.title, required: entry.required },
    ]);
  });

  return {
    items: imported.flatMap(({ items }) => items),
    message: fitText(form.description, MAX_FORM_MESSAGE_LENGTH),
    skipped: imported.flatMap(({ skipped }) => skipped),
    title: fitText(form.title ?? "", MAX_LABEL_LENGTH) || "Imported questions",
  };
};
