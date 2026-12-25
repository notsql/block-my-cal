import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

// Drives the typeable hour and minute: a text input with a list, by its accessible name.
export const clockInput = async (name: string): Promise<HTMLInputElement> => {
  const input = await screen.findByRole("combobox", { name });

  if (!(input instanceof HTMLInputElement)) {
    throw new TypeError(`${name} is not a text input`);
  }

  return input;
};

export const clockValue = async (name: string): Promise<string> =>
  (await clockInput(name)).value;

// Opens the list without typing. It opens as the mouse goes down.
export const openClock = async (name: string): Promise<HTMLElement> => {
  const input = await clockInput(name);

  fireEvent.mouseDown(input);
  act(() => {
    input.focus();
  });
  fireEvent.mouseUp(input);
  fireEvent.click(input);

  return await screen.findByRole("listbox");
};

export const optionNamesIn = (list: HTMLElement): string[] =>
  within(list)
    .queryAllByRole("option")
    .map(
      (option) => option.getAttribute("aria-label") ?? option.textContent ?? ""
    );

export const closeClock = async (name: string) => {
  fireEvent.keyDown(await clockInput(name), { key: "Escape" });

  await waitFor(() => {
    if (screen.queryByRole("listbox") !== null) {
      throw new Error(`The ${name} list is still open`);
    }
  });
};

// Every option's name, read from a list opened and closed again.
export const clockOptions = async (name: string): Promise<string[]> => {
  const names = optionNamesIn(await openClock(name));
  await closeClock(name);

  return names;
};

// A mouse pick starts on the item, so the press comes before the click.
export const pickClock = async (name: string, option: string) => {
  const item = within(await openClock(name)).getByRole("option", {
    name: option,
  });

  fireEvent.pointerDown(item);
  fireEvent.click(item);
};

// The input type marks it as typed, which opens the list; autofill has none.
export const typeClock = async (name: string, text: string) => {
  const input = await clockInput(name);

  act(() => {
    input.focus();
  });
  fireEvent.input(input, {
    inputType: text === "" ? "deleteContentBackward" : "insertText",
    target: { value: text },
  });
};

// Enter submits the surrounding form unless the field has used it, as in a browser.
export const pressEnter = async (name: string) => {
  const input = await clockInput(name);
  const unused = fireEvent.keyDown(input, { key: "Enter" });

  if (unused) {
    input.form?.requestSubmit();
  }
};

// Tabs on to the next control after the field and its own list button.
export const leaveClock = async (name: string) => {
  const input = await clockInput(name);
  const own = input.closest("[data-slot=input-group]");
  const controls = [
    ...document.querySelectorAll<HTMLElement>(
      "input:not([type=hidden]):not(:disabled), button:not(:disabled)"
    ),
  ].filter((control) => control === input || !own?.contains(control));
  const next =
    controls[controls.indexOf(input) + 1] ?? controls.at(0) ?? document.body;

  fireEvent.keyDown(input, { key: "Tab" });
  act(() => {
    next.focus();
  });
};
