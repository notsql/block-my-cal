import { fireEvent } from "@testing-library/react";

// Fields that stop a browser submitting a form with no submit button once there are two.
const BLOCKING = [
  "date",
  "datetime-local",
  "email",
  "month",
  "number",
  "password",
  "search",
  "tel",
  "text",
  "time",
  "url",
  "week",
];

const blockingFields = (form: HTMLFormElement) =>
  [...form.elements].filter(
    (element) =>
      element instanceof HTMLInputElement && BLOCKING.includes(element.type)
  );

// jsdom does not submit a form on Enter, so this does what a browser does: unless the key
// press was cancelled, it clicks the form's submit button, which does nothing while disabled.
// Without such a button, only a form with a single field is submitted.
export const pressEnter = (input: HTMLInputElement) => {
  const carriesOn = fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
  const submit = input.form?.querySelector("button[type=submit]");

  if (!(carriesOn && input.form)) {
    return;
  }

  if (submit) {
    fireEvent.click(submit);
    return;
  }

  if (blockingFields(input.form).length === 1) {
    fireEvent.submit(input.form);
  }
};
