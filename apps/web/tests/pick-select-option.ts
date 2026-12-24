import { fireEvent, screen, within } from "@testing-library/react";

// Opens a shadcn Select by its name and returns its list of options.
export const openSelect = async (name: string): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole("combobox", { name }));

  return await screen.findByRole("listbox");
};

// A mouse pick starts on the item, so the press comes before the click.
export const pickSelectOption = async (name: string, option: string) => {
  const item = within(await openSelect(name)).getByRole("option", {
    name: option,
  });

  fireEvent.pointerDown(item);
  fireEvent.click(item);
};

// What a Select shows as chosen, without its arrow.
export const selectedOption = async (name: string): Promise<string | null> => {
  const trigger = await screen.findByRole("combobox", { name });

  return trigger.querySelector("[data-slot=select-value]")?.textContent ?? null;
};
