import { MAX_FORM_MESSAGE_LENGTH } from "@bmc/models/event";
import { MAX_LABEL_LENGTH } from "@bmc/models/form-item";
import type { ImportedForm } from "@bmc/models/imported-form";
import { fitText } from "@bmc/models/imported-form";

import type { ImportedItems } from "../form-import/imported-items";
import {
  joinItems,
  questionItems,
  rowLabel,
  sectionItems,
} from "../form-import/imported-items";
import { answerKind, GoogleType } from "./answer-kind";
import type { GoogleItem } from "./schema";
import { NO_ENTRY, parseGoogleForm } from "./schema";

// Each row is an entry with its own columns.
const gridItems = (item: GoogleItem): ImportedItems => {
  const { items, skipped } = joinItems(
    item.entries.map((entry) =>
      questionItems(item, answerKind(item.type, entry), [
        {
          label: rowLabel(item.title, entry.labels[0] ?? ""),
          required: entry.required,
        },
      ])
    )
  );

  // Rows without columns are left out as the one grid they are.
  return { items, skipped: skipped.slice(0, 1) };
};

const importItem = (item: GoogleItem): ImportedItems => {
  if (item.type === GoogleType.Section) {
    return sectionItems(item);
  }

  if (item.type === GoogleType.Grid) {
    return gridItems(item);
  }

  const [entry = NO_ENTRY] = item.entries;

  return questionItems(item, answerKind(item.type, entry), [
    { label: item.title, required: entry.required },
  ]);
};

// Takes the data in a public form's page, and throws when it isn't a form.
export const toImportedForm = (data: unknown): ImportedForm => {
  const form = parseGoogleForm(data);
  const title = form.title.trim() || form.documentTitle.trim();

  return {
    ...joinItems(form.items.map(importItem)),
    message: fitText(form.description, MAX_FORM_MESSAGE_LENGTH),
    title: fitText(title || "Imported questions", MAX_LABEL_LENGTH),
  };
};
