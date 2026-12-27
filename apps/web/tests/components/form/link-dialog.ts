import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect } from "vitest";

import { click } from "../../click";

type Title = "Add link" | "Edit link";

export const findLinkDialog = async (title: Title = "Add link") =>
  await screen.findByRole("dialog", { name: title });

export const openLinkDialog = async (title?: Title) => {
  click(screen.getByRole("button", { name: "Link" }));

  return await findLinkDialog(title);
};

export const urlField = (dialog: HTMLElement) =>
  within(dialog).getByRole("textbox", { name: "URL" });

export const typeUrl = (dialog: HTMLElement, address: string) => {
  const url = urlField(dialog);
  click(url);
  fireEvent.change(url, { target: { value: address } });
};

export const saveLink = async (dialog: HTMLElement, address: string) => {
  typeUrl(dialog, address);
  click(within(dialog).getByRole("button", { name: "Save" }));
  // Whatever the dialog does next has happened by then.
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
};

export const waitForNoDialog = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
};
