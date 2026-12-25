import { fireEvent } from "@testing-library/react";

// jsdom does not press a button on Space, so this does what a browser does: unless the key
// press was cancelled, a native control is clicked. Anything else must handle the key itself.
export const pressSpace = (control: HTMLElement) => {
  const key = { code: "Space", key: " " };
  const downCarriesOn = fireEvent.keyDown(control, key);
  const upCarriesOn = fireEvent.keyUp(control, key);
  const isNative =
    control instanceof HTMLButtonElement || control instanceof HTMLInputElement;

  if (isNative && downCarriesOn && upCarriesOn) {
    fireEvent.click(control);
  }
};
