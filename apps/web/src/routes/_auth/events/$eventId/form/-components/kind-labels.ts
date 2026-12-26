import { FormItemKind } from "@bmc/models/form-item";

export const QUESTION_KINDS = [
  { value: FormItemKind.ShortText, label: "Short answer" },
  { value: FormItemKind.LongText, label: "Paragraph" },
  { value: FormItemKind.SingleChoice, label: "Choose one" },
  { value: FormItemKind.MultiChoice, label: "Choose several" },
  { value: FormItemKind.YesNo, label: "Yes or no" },
];

export const kindLabel = (kind: FormItemKind): string | undefined =>
  QUESTION_KINDS.find(({ value }) => value === kind)?.label;

export const isChoiceKind = (kind: FormItemKind): boolean =>
  kind === FormItemKind.SingleChoice || kind === FormItemKind.MultiChoice;
