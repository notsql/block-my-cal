import { fireEvent } from "@testing-library/react";

// jsdom does not submit a form on Enter, so this does what a browser does: unless the key
// press was cancelled, it clicks the form's submit button, which does nothing while disabled.
export const pressEnter = (input: HTMLInputElement) => {
  const carriesOn = fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
  const submit = input.form?.querySelector("button[type=submit]");

  if (carriesOn && submit) {
    fireEvent.click(submit);
  }
};
