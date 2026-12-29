import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/form/index";

import { api } from "../../../../../../../api-fake";
import { waitForLoadedCode } from "../../../../../../../loaded-code";
import { openRoute } from "../../../../../../../open-routes";
import { queryClientWithoutRetries } from "../../../../../../../settings-fixtures";
import { EVENT_ID, serveForm, settle, view } from "../form-page";

export const FORM_TAB = `/events/${EVENT_ID}/form`;
export const IMPORT_LINK = `${FORM_TAB}?import=link`;
export const IMPORT_GOOGLE = `${FORM_TAB}?import=google`;
export const IMPORT = "Import questions";

// The Form tab at an address of its own, without waiting for anything to be on it.
export const openAddress = async (address: string) =>
  await openRoute({
    address,
    blank: ["/events/$eventId"],
    id: "/_auth/events/$eventId/form/",
    path: "/events/$eventId/form/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });

export type Page = Awaited<ReturnType<typeof openAddress>>;

export const findDialog = async () => {
  const found = await screen.findByRole("dialog", { name: IMPORT });
  await waitForLoadedCode();

  return found;
};

export const dialog = () => screen.getByRole("dialog", { name: IMPORT });

export const button = (name: string) =>
  within(dialog()).getByRole("button", { name });

export const box = (name: string) =>
  within(dialog()).getByRole("checkbox", { name });

export const isTicked = (control: HTMLElement) =>
  control.getAttribute("aria-checked") === "true";

export const pressEscape = () => {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    code: "Escape",
    key: "Escape",
  });
};

export const waitForNoDialog = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
};

// Back on the Form tab, whose address took the place of the dialog's in the history.
export const expectClosed = async ({ router }: Page, entries = 1) => {
  await waitFor(() => {
    expect(router.state.location.href).toBe(FORM_TAB);
  });
  await waitForNoDialog();
  await settle();
  expect(router.state.location.href).toBe(FORM_TAB);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(router.history.length).toBe(entries);
  // It can be used again.
  screen.getByRole("link", { name: IMPORT });
};

// Keeps what is imported, so it is there when the page asks for the form again.
export const serveImports = () => {
  serveForm([]);
  api("form.import").mockImplementation(({ items }) => {
    const stored = items.map((item: Parameters<typeof view>[0], at: number) =>
      view({ ...item, id: `itm_01jh000000000000000000000${at}` })
    );
    api("form.get").mockResolvedValue(stored);

    return Promise.resolve(stored);
  });
};
