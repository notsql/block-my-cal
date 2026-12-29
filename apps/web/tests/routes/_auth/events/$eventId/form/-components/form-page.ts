import type { FormItem, FormItemView } from "@bmc/models/form-item";
import { formItemSchema } from "@bmc/models/form-item";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect } from "vitest";

import { toZonedClockTime } from "@/lib/zoned-clock-time";
import { Route } from "@/routes/_auth/events/$eventId/form/index";

import { api } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
import {
  queryMessage,
  visibleText,
} from "../../../../../../components/booking/message-queries";
import { waitForLoadedCode } from "../../../../../../loaded-code";
import { openRoute } from "../../../../../../open-routes";
import { pressEnter } from "../../../../../../press-enter";
import { isCaretAtEnd, replaceText } from "../../../../../../rich-text";
import { queryClientWithoutRetries } from "../../../../../../settings-fixtures";
import { eventFixture } from "../../-components/event-fixture";

export const EVENT_ID = "evt_01jh0000000000000000000000";
export const DETAILS = "Your details";
export const TIMES = "When are you free?";
export const EDIT_NAME = "Edit event name";
// The event's name, facts and messages have one too, but are not questions or sections.
const EDIT =
  /^Edit (?!(?:event name|dates|meeting length|format|time zone|deadline|event description|thank-you message)$)/u;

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

// The moment a clock time stands for in a zone, as the API works it out.
const toInstant = (clock: string, timeZone: string): Date => {
  const guess = new Date(`${clock}Z`);
  const shown = new Date(`${toZonedClockTime(guess, timeZone)}Z`);

  return new Date(2 * guess.getTime() - shown.getTime());
};

// The event as the API keeps it, so a change is there when the page asks again.
const serveEvent = (overrides: Parameters<typeof eventFixture>[0]) => {
  let event = eventFixture(overrides);

  api("event.get").mockImplementation(() => Promise.resolve(event));
  api("event.update").mockImplementation(
    ({ bulkDeadline, eventId: _eventId, name, ...settings }) => {
      event = {
        ...event,
        ...settings,
        bulkDeadline:
          bulkDeadline === null
            ? null
            : toInstant(bulkDeadline, settings.timeZone),
        name: name.trim(),
      };

      return Promise.resolve(event);
    }
  );
  api("form.setMessage").mockImplementation(({ message }) => {
    event = { ...event, formMessage: message.trim() };

    return Promise.resolve({ formMessage: event.formMessage });
  });

  return { message: () => event.formMessage, name: () => event.name };
};

// The Form tab at its own address, with other pages to leave for.
export const openFormPage = async (
  event: Parameters<typeof eventFixture>[0] = {}
) => {
  const served = serveEvent(event);
  const page = await openRoute({
    address: `/events/${EVENT_ID}/form`,
    blank: ["/events/$eventId", "/events/$eventId/settings"],
    id: "/_auth/events/$eventId/form/",
    path: "/events/$eventId/form/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });

  return { ...page, ...served };
};

export const openForm = async (
  items: FormItemView[],
  event?: Parameters<typeof eventFixture>[0]
) => {
  const form = serveForm(items);
  const page = await openFormPage(event);
  await screen.findByRole("region", { name: DETAILS });
  // The page fetches the rich text editor by itself, normally before anyone opens one.
  await waitForLoadedCode();

  return { ...page, ...form };
};

export const button = (name: string) => screen.getByRole("button", { name });

export const press = (name: string) => {
  click(button(name));
};

// The open editor, to look only inside it.
export const editor = (): HTMLElement => {
  const form = document.querySelector<HTMLElement>("#item-form");

  if (form === null) {
    throw new Error("No question or section is open");
  }

  return form;
};

export const isDisabled = (control: HTMLElement) =>
  control.hasAttribute("disabled") ||
  control.getAttribute("aria-disabled") === "true";

export const block = (name: string) => screen.getByRole("region", { name });

export const field = (name: string) => screen.getByRole("textbox", { name });

const isPlainField = (
  control: HTMLElement
): control is HTMLInputElement | HTMLTextAreaElement =>
  control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement;

// Puts text in place of what a field holds. In a formatted one, "\n" is a line break and "\n\n" a
// new paragraph, and nothing in it is taken for formatting.
export const type = (name: string, value: string) => {
  const control = field(name);

  if (isPlainField(control)) {
    fireEvent.change(control, { target: { value } });
    return;
  }

  replaceText(control, value);
};

// The text a field shows, which for a formatted one is without any markers.
export const textIn = (name: string): string => {
  const control = field(name);

  return isPlainField(control) ? control.value : visibleText(control);
};

export const hasCaretAtEnd = (name: string): boolean => {
  const control = field(name);

  return isPlainField(control)
    ? control.selectionStart === control.value.length &&
        control.selectionEnd === control.value.length
    : isCaretAtEnd(control);
};

// Every box around exactly this text, from the outermost.
export const boxesOf = (text: string): HTMLElement[] => {
  const boxes: HTMLElement[] = [];
  let box = queryMessage(text);

  while (box !== null && visibleText(box) === text) {
    boxes.unshift(box);
    box = box.parentElement;
  }

  if (boxes.length === 0) {
    throw new Error(`"${text}" is not on the page`);
  }

  return boxes;
};

// What each save of the event's settings sent.
export const sentSettings = () =>
  api("event.update").mock.calls.map(([input]) => input);

// Lets a save through only when told to.
export const holdSave = (
  procedure: "event.update" | "form.create" | "form.setMessage" | "form.update"
) => {
  const save = api(procedure).getMockImplementation();
  const gate = Promise.withResolvers<undefined>();
  api(procedure).mockImplementationOnce(async (input) => {
    await gate.promise;

    return await save?.(input);
  });

  return () => {
    gate.resolve(undefined);
  };
};

// Clicks something that does nothing itself.
export const clickAway = () => {
  click(screen.getByRole("heading", { level: 2, name: "Form" }));
};

export const enter = (name: string) => {
  pressEnter(field(name) as HTMLInputElement);
};

// jsdom does not move focus on Tab, so this names where the browser would take it.
export const tabTo = (target: HTMLElement, shiftKey = false) => {
  const key = { code: "Tab", key: "Tab", shiftKey };
  fireEvent.keyDown(document.activeElement ?? document.body, key);
  act(() => {
    target.focus();
  });
  fireEvent.keyUp(target, key);
};

// Lets everything already under way finish.
export const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
  });
};

export const expectNothingSent = () => {
  expect(api("event.update")).not.toHaveBeenCalled();
  expect(api("form.create")).not.toHaveBeenCalled();
  expect(api("form.update")).not.toHaveBeenCalled();
  expect(api("form.setMessage")).not.toHaveBeenCalled();
};

export const waitForClosedEditor = async () => {
  await waitFor(() => {
    expect(document.querySelector("#item-form")).toBeNull();
  });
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
  click(await screen.findByRole("button", { name }));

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
