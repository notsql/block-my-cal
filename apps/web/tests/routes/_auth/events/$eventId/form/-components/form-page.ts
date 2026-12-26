import type { FormItem, FormItemView } from "@bmc/models/form-item";
import { formItemSchema } from "@bmc/models/form-item";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/form/index";

import { api } from "../../../../../../api-fake";
import { openRoute } from "../../../../../../open-routes";
import { queryClientWithoutRetries } from "../../../../../../settings-fixtures";
import { eventFixture } from "../../-components/event-fixture";

export const EVENT_ID = "evt_01jh0000000000000000000000";
export const DETAILS = "Your details";
const EDIT = /^Edit /u;

export const view = (item: FormItem, answerCount = 0): FormItemView => ({
  ...item,
  answerCount,
});

const isSection = ({ kind }: FormItemView) => kind === "section";

// Where a section's questions end, from `start` on.
const blockEnd = (items: FormItemView[], start: number): number => {
  const next = items.findIndex(
    (item, index) => index >= start && isSection(item)
  );

  return next === -1 ? items.length : next;
};

// An event's form as the API keeps it, so a change is there when the page asks again.
export const serveForm = (start: FormItemView[]) => {
  let items = start;

  const blockOf = (itemId: string): FormItemView[] => {
    const index = items.findIndex(({ id }) => id === itemId);
    const item = items[index];

    return item !== undefined && isSection(item)
      ? items.slice(index, blockEnd(items, index + 1))
      : items.slice(index, index + 1);
  };

  api("form.get").mockImplementation(() => Promise.resolve(items));
  api("form.create").mockImplementation(async ({ afterId, ...input }) => {
    const created = {
      ...(await formItemSchema.parseAsync(input)),
      answerCount: 0,
      id: `itm_01jh00000000000000000009${items.length}`,
    };
    const at =
      afterId === undefined
        ? items.length
        : items.findIndex(({ id }) => id === afterId) + 1;
    items = items.toSpliced(at, 0, created);

    return created;
  });
  api("form.update").mockImplementation(async ({ itemId, ...input }) => {
    const settings = await formItemSchema.parseAsync(input);
    items = items.map((item) =>
      item.id === itemId ? { ...item, ...settings } : item
    );

    return items.find(({ id }) => id === itemId);
  });
  api("form.remove").mockImplementation(({ itemId }) => {
    const gone = blockOf(itemId);
    items = items.filter((item) => !gone.includes(item));

    return Promise.resolve();
  });
  api("form.move").mockImplementation(({ afterId, itemId }) => {
    const moved = blockOf(itemId);
    const [first] = moved;
    const others = items.filter((item) => !moved.includes(item));
    const after = others.findIndex(({ id }) => id === afterId) + 1;
    const at =
      first !== undefined && isSection(first) ? blockEnd(others, after) : after;
    items = others.toSpliced(at, 0, ...moved);

    return Promise.resolve(items);
  });

  return { items: () => items };
};

// The Form tab at its own address, with other pages to leave for.
export const openFormPage = async (
  role: "host" | "organiser" = "organiser"
) => {
  api("event.get").mockResolvedValue(eventFixture({ role }));

  return await openRoute({
    address: `/events/${EVENT_ID}/form`,
    blank: ["/events/$eventId", "/events/$eventId/settings"],
    id: "/_auth/events/$eventId/form/",
    path: "/events/$eventId/form/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });
};

export const openForm = async (items: FormItemView[]) => {
  const form = serveForm(items);
  const page = await openFormPage();
  await screen.findByRole("region", { name: DETAILS });

  return { ...page, ...form };
};

export const button = (name: string) => screen.getByRole("button", { name });

export const press = (name: string) => {
  fireEvent.click(button(name));
};

export const block = (name: string) => screen.getByRole("region", { name });

export const field = (name: string) => screen.getByRole("textbox", { name });

export const type = (name: string, value: string) => {
  fireEvent.change(field(name), { target: { value } });
};

export const editButtons = () =>
  screen.queryAllByRole("button", { name: EDIT });

// Every question and section on the page, from the top, by its Edit button.
export const labels = () =>
  editButtons().map((edit) =>
    (edit.getAttribute("aria-label") ?? edit.textContent).replace(EDIT, "")
  );

export const waitForLabels = async (expected: string[]) => {
  await waitFor(() => {
    expect(labels()).toEqual(expected);
  });
};

export const openActions = async (name: string): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole("button", { name }));

  return await screen.findByRole("menu");
};

export const pickAction = async (menuName: string, action: string) => {
  const menu = await openActions(menuName);

  fireEvent.click(within(menu).getByRole("menuitem", { name: action }));
};

export const waitForFocus = async (find: () => HTMLElement) => {
  await waitFor(() => {
    expect(document.activeElement).toBe(find());
  });
};
