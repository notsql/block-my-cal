import { screen } from "@testing-library/react";

type QuestionRole = "textbox" | "radiogroup" | "group";

// A question's control. Its name starts with the label; "(optional)" may follow.
export const question = (role: QuestionRole, label: string): HTMLElement =>
  screen.getByRole(role, { name: (name) => name.startsWith(label) });

export const queryQuestion = (
  role: QuestionRole,
  label: string
): HTMLElement | null =>
  screen.queryByRole(role, { name: (name) => name.startsWith(label) });

// A group of choices may carry an attribute itself or on the choices inside it.
const withInner = (control: HTMLElement): Element[] => [
  control,
  ...control.querySelectorAll("*"),
];

export const isInvalid = (control: HTMLElement): boolean =>
  withInner(control).some(
    (element) => element.getAttribute("aria-invalid") === "true"
  );

export const isRequired = (control: HTMLElement): boolean =>
  control.hasAttribute("required") ||
  control.getAttribute("aria-required") === "true";

// The elements a control names as its description.
export const descriptions = (control: HTMLElement): HTMLElement[] =>
  withInner(control)
    .flatMap(
      (element) => element.getAttribute("aria-describedby")?.split(" ") ?? []
    )
    .flatMap((id) => document.querySelector<HTMLElement>(`[id="${id}"]`) ?? []);

// Browsers fold line breaks into spaces unless the text's styles keep them.
export const keepsLineBreaks = (element: HTMLElement): boolean =>
  element.textContent.includes("\n") &&
  element.closest(
    ".whitespace-pre-line, .whitespace-pre-wrap, .whitespace-break-spaces"
  ) !== null;

export const hasFocus = (control: HTMLElement): boolean =>
  control.contains(document.activeElement);

export const isChecked = (choice: HTMLElement): boolean =>
  choice.getAttribute("aria-checked") === "true";

// Whether `later` comes after `earlier` on the page.
export const follows = (earlier: HTMLElement, later: HTMLElement): boolean =>
  earlier.compareDocumentPosition(later) === Node.DOCUMENT_POSITION_FOLLOWING;
