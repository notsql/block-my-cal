import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import {
  getMessage,
  visibleText,
} from "../../../../../../components/booking/message-queries";
import {
  editorShape,
  guestShape,
  guestText,
} from "../../../../../../components/booking/message-shape";
import {
  descriptions,
  follows,
} from "../../../../../../components/booking/question-queries";
import { insertText, placeCaret } from "../../../../../../rich-text";
import { handles, stubFinePointer } from "./drag";
import {
  block,
  button,
  clickAway,
  DETAILS,
  EVENT_ID,
  expectNothingSent,
  field,
  holdSave,
  openForm,
  press,
  settle,
  tabTo,
  textIn,
  type,
  view,
  waitForFocus,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const ADD = "Add event description";
const EDIT = "Edit event description";
const HINT = "Guests see this before they start.";
const PLACEHOLDER = "Tell guests what this is about and how to prepare.";
const SAVES = "Saves when you click away";
const TOO_LONG = "Keep the message under 5001 characters";
const UNSAVED = "Leave without saving?";
const MESSAGE = "Welcome!\nBring your student card.";
const CHANGED = "Welcome!\nBring your passport.";
const FORM_PATH = `/events/${EVENT_ID}/form`;
const SETTINGS_PATH = `/events/${EVENT_ID}/settings`;
const FORM = [view(studentNumber()), view(driver()), view(aboutYou())];

const openWith = async (formMessage = MESSAGE) =>
  await openForm(FORM, { formMessage });

const openChanged = async (text = CHANGED) => {
  const page = await openWith();
  press(EDIT);
  await waitForFocus(() => field("Event description"));
  type("Event description", text);

  return page;
};

const queryField = () =>
  screen.queryByRole("textbox", { name: "Event description" });

const waitForClosed = async (opener = EDIT) => {
  await screen.findByRole("button", { name: opener });
  expect(queryField()).toBeNull();
};

const waitForMessage = async (message: string) => {
  await waitFor(() => {
    getMessage(message, block("Event description"));
  });
};

const pressKey = (key: string) =>
  fireEvent.keyDown(field("Event description"), { code: key, key });

describe("the event description at the top of the form", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("before it is opened", () => {
    it("can be added, above the details, when there is none", async () => {
      await openForm(FORM, { formMessage: "" });

      const add = screen.getByRole("button", {
        description: PLACEHOLDER,
        name: ADD,
      });
      screen.getByText(PLACEHOLDER);
      expect(follows(add, block(DETAILS))).toBe(true);
      expect(
        screen.queryByRole("region", { name: "Event description" })
      ).toBeNull();
      expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
    });

    it("is shown as guests see it, above the details", async () => {
      await openWith();

      const region = block("Event description");
      getMessage(MESSAGE, region);
      expect(follows(region, block(DETAILS))).toBe(true);
      expect(screen.queryByRole("button", { name: ADD })).toBeNull();
    });

    it("can only be edited, not dragged or moved", async () => {
      stubFinePointer();
      await openWith();

      expect(within(block("Event description")).getAllByRole("button")).toEqual(
        [button(EDIT)]
      );
      expect(handles()).toHaveLength(FORM.length);
      expect(
        block("Event description").querySelector("[draggable=true]")
      ).toBeNull();
    });

    it("has no link that can be used", async () => {
      const message = "Read https://example.com/faq first.";
      await openWith(message);

      const region = block("Event description");
      getMessage(message, region);
      expect(
        [
          ...region.querySelectorAll("a[href], [tabindex='0']:not(button)"),
        ].filter((element) => element.closest("[inert], [hidden]") === null)
      ).toEqual([]);
    });

    it("is shown formatted but inert, and edited formatted", async () => {
      const message = "**Bring** your\n- [card](https://example.com)";
      await openWith(message);

      const region = block("Event description");
      const shown = [
        ...region.querySelectorAll<HTMLElement>("strong, ul, a"),
      ].filter((element) => element.closest("[hidden]") === null);
      expect(shown.map((element) => visibleText(element))).toEqual([
        "Bring",
        "card",
        "card",
      ]);
      expect(
        shown.filter((element) => element.closest("[inert]") === null)
      ).toEqual([]);

      press(EDIT);

      expect(editorShape(field("Event description"))).toEqual(
        guestShape(message)
      );
    });

    it.each([
      ["**Bring** your [card](https://example.com)", "Bring your card"],
      ["Welcome!\n\n- *Card*\n- Pen", "Welcome! Card Pen"],
      ["**Pay** 5 * 3\nfor snake_case", "Pay 5 * 3 for snake_case"],
    ])(
      "describes its edit button without the markers (%j)",
      async (message, description) => {
        await openWith(message);

        expect(
          descriptions(button(EDIT))
            .map((element) => visibleText(element).replace(/\s+/gu, " "))
            .join(" ")
        ).toBe(description);
      }
    );

    it("can be edited by a host", async () => {
      await openForm(FORM, { formMessage: MESSAGE, role: "host" });

      press(EDIT);

      expect(textIn("Event description")).toBe(MESSAGE);
    });
  });

  it.each([
    [ADD, ""],
    [EDIT, MESSAGE],
  ])("opens in its place, ready to type (%s)", async (opener, message) => {
    await openWith(message);

    press(opener);

    await waitForFocus(() => field("Event description"));
    expect(field("Event description").getAttribute("aria-multiline")).toBe(
      "true"
    );
    expect(textIn("Event description")).toBe(message);
    expect(follows(field("Event description"), block(DETAILS))).toBe(true);
    screen.getByText(HINT);
    screen.getByText(SAVES);
    button("Cancel");
    expect(screen.queryByRole("button", { name: opener })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });

  describe("saving", () => {
    it.each([
      [ADD, ""],
      [EDIT, MESSAGE],
    ])("happens on a click away (%s)", async (opener, before) => {
      const { message } = await openWith(before);
      press(opener);
      type("Event description", CHANGED);

      clickAway();

      await waitForClosed();
      await waitForMessage(CHANGED);
      await waitFor(() => {
        expect(screen.getByRole("status").textContent).toBe("Saved");
      });
      expect(guestText(message())).toBe(CHANGED);
      expect(api("form.setMessage").mock.calls).toEqual([
        [{ eventId: EVENT_ID, message: expect.any(String) }],
      ]);
      // Focus is not pulled back to it.
      expect(document.activeElement).toBe(document.body);
    });

    it("says so meanwhile, and sends one request", async () => {
      await openChanged();
      const letThrough = holdSave("form.setMessage");

      clickAway();

      await screen.findByText("Saving…");
      expect(screen.queryByText(SAVES)).toBeNull();
      clickAway();
      await settle();
      letThrough();
      await waitForClosed();
      expect(api("form.setMessage")).toHaveBeenCalledOnce();
    });

    it("happens when Tab leaves the editor, not within it", async () => {
      await openChanged();

      tabTo(button("Cancel"));
      await settle();
      expect(queryField()).not.toBeNull();
      expectNothingSent();

      tabTo(button("Edit Student number"));

      await waitForClosed();
      await waitForMessage(CHANGED);
      expect(document.activeElement).toBe(button("Edit Student number"));
      expect(api("form.setMessage")).toHaveBeenCalledOnce();
    });

    it("does not happen on Enter, which makes a new paragraph", async () => {
      await openChanged();

      placeCaret(field("Event description"), "end");
      pressKey("Enter");
      insertText(field("Event description"), "Thanks");
      await settle();

      expect(textIn("Event description")).toBe(`${CHANGED}\n\nThanks`);
      expectNothingSent();
    });

    it("sends nothing when the text is unchanged", async () => {
      await openWith();
      press(EDIT);

      clickAway();

      await waitForClosed();
      await waitForMessage(MESSAGE);
      expect(screen.getByRole("status").textContent).not.toBe("Saved");
      expectNothingSent();
    });

    it.each(["", " \n "])("removes it when cleared (%j)", async (text) => {
      const { message } = await openChanged(text);

      clickAway();

      await waitForClosed(ADD);
      expect(message()).toBe("");
      expect(api("form.setMessage")).toHaveBeenCalledOnce();
      expect(
        screen.queryByRole("region", { name: "Event description" })
      ).toBeNull();
    });
  });

  it.each([
    ["Escape", ADD, "", () => pressKey("Escape")],
    ["Escape", EDIT, MESSAGE, () => pressKey("Escape")],
    ["Cancel", ADD, "", () => press("Cancel")],
    ["Cancel", EDIT, MESSAGE, () => press("Cancel")],
  ])(
    "closes unsaved on %s, back to its button (%s)",
    async (_key, opener, before, leave) => {
      const { message } = await openWith(before);
      press(opener);
      await waitForFocus(() => field("Event description"));
      type("Event description", CHANGED);

      leave();

      await waitForClosed(opener);
      await waitForFocus(() => button(opener));
      await settle();
      expect(message()).toBe(before);
      expectNothingSent();

      press(opener);
      expect(textIn("Event description")).toBe(before);
    }
  );

  describe("with a problem", () => {
    it("stays open when too long, sending nothing", async () => {
      await openChanged("a".repeat(5001));

      clickAway();

      await screen.findByText(TOO_LONG);
      await waitForFocus(() => field("Event description"));
      expect(field("Event description").getAttribute("aria-invalid")).toBe(
        "true"
      );
      expectNothingSent();

      // The spaces around it do not count.
      type("Event description", ` ${"a".repeat(5000)}\n`);
      clickAway();
      await waitForClosed();
      await waitForMessage("a".repeat(5000));
    });

    it.each([
      [
        "the reason",
        refusal("NOT_FOUND", "[event] Event not found"),
        "Event not found",
      ],
      [
        "what to do when the connection drops",
        new TypeError("Failed to fetch"),
        "We couldn't save this. Check your connection and try again.",
      ],
    ])(
      "keeps the text when a save fails, with %s",
      async (_case, error, alert) => {
        const { message } = await openChanged();
        api("form.setMessage").mockRejectedValueOnce(error);

        clickAway();

        await screen.findByText(alert);
        expect(textIn("Event description")).toBe(CHANGED);
        expect(screen.getByRole("status").textContent).not.toBe("Saved");
        expect(message()).toBe(MESSAGE);

        clickAway();
        await waitForClosed();
        expect(guestText(message())).toBe(CHANGED);
        expect(api("form.setMessage")).toHaveBeenCalledTimes(2);
      }
    );
  });

  describe("moving between it and the questions", () => {
    it.each([
      ["Edit Can you drive?", "Question", "Can you drive?"],
      ["Edit About you", "Section title", "About you"],
      ["Add question to About you", "Question", ""],
      ["Add section", "Section title", ""],
    ])(
      "saves it, then opens the one chosen (%s)",
      async (other, name, value) => {
        const { message } = await openChanged();

        press(other);

        await waitForFocus(() => field(name));
        expect(field(name)).toHaveProperty("value", value);
        await waitForClosed();
        await waitForMessage(CHANGED);
        expect(guestText(message())).toBe(CHANGED);
        expect(api("form.setMessage")).toHaveBeenCalledOnce();
      }
    );

    it("just switches when it is unchanged", async () => {
      await openWith();
      press(EDIT);

      press("Edit Can you drive?");

      await waitForFocus(() => field("Question"));
      await waitForClosed();
      expectNothingSent();
    });

    it.each([
      ["Edit Student number", "Question", "form.update", EDIT, MESSAGE],
      ["Edit About you", "Section title", "form.update", ADD, ""],
      ["Add question to About you", "Question", "form.create", EDIT, MESSAGE],
      ["Add section", "Section title", "form.create", ADD, ""],
    ])(
      "saves what was open before opening it (%s)",
      async (first, name, procedure, opener, message) => {
        const { items } = await openWith(message);
        press(first);
        type(name, "Shoe size");

        press(opener);

        await waitForFocus(() => field("Event description"));
        expect(textIn("Event description")).toBe(message);
        await screen.findByRole("button", { name: "Edit Shoe size" });
        expect(screen.queryByRole("textbox", { name })).toBeNull();
        expect(items().map(({ label }) => label)).toContain("Shoe size");
        expect(api(procedure)).toHaveBeenCalledOnce();
        expect(api("form.setMessage")).not.toHaveBeenCalled();
      }
    );

    it("stays at a question with a problem", async () => {
      await openWith();
      press("Edit Student number");
      type("Question", " ");

      press(EDIT);

      await screen.findByText("Enter a question or title");
      await waitForFocus(() => field("Question"));
      expect(queryField()).toBeNull();
      expectNothingSent();
    });

    it("stays at the message when it is too long, and forgets the choice", async () => {
      await openChanged("a".repeat(5001));

      press("Edit Can you drive?");

      await screen.findByText(TOO_LONG);
      await waitForFocus(() => field("Event description"));
      button("Edit Can you drive?");
      expectNothingSent();

      type("Event description", CHANGED);
      clickAway();
      await waitForClosed();
      expect(screen.queryByRole("textbox", { name: "Question" })).toBeNull();
    });
  });

  describe("leaving the page", () => {
    // Without a text, it is left as it was.
    const leaveWith = async (text?: string) => {
      const { message, router } = await openWith();
      press(EDIT);
      await waitForFocus(() => field("Event description"));

      if (text !== undefined) {
        type("Event description", text);
      }

      return {
        leave: () => {
          act(() => {
            router.history.push(SETTINGS_PATH);
          });
        },
        message,
        path: () => router.state.location.pathname,
      };
    };

    it("saves first, then goes", async () => {
      const { leave, message, path } = await leaveWith(CHANGED);
      const letThrough = holdSave("form.setMessage");

      leave();

      await waitFor(() => {
        expect(api("form.setMessage")).toHaveBeenCalledOnce();
      });
      expect(path()).toBe(FORM_PATH);
      letThrough();

      await waitFor(() => {
        expect(path()).toBe(SETTINGS_PATH);
      });
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(guestText(message())).toBe(CHANGED);
      expect(api("form.setMessage")).toHaveBeenCalledOnce();
    });

    it("goes straight away when it is unchanged", async () => {
      const { leave, path } = await leaveWith();

      leave();

      await waitFor(() => {
        expect(path()).toBe(SETTINGS_PATH);
      });
      expectNothingSent();
    });

    it("asks when it is too long", async () => {
      const text = "a".repeat(5001);
      const { leave, path } = await leaveWith(text);

      leave();
      await screen.findByRole("alertdialog", { name: UNSAVED });
      press("Keep editing");

      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(path()).toBe(FORM_PATH);
      screen.getByText(TOO_LONG);
      expect(textIn("Event description")).toBe(text);

      leave();
      await screen.findByRole("alertdialog", { name: UNSAVED });
      press("Leave without saving");
      await waitFor(() => {
        expect(path()).toBe(SETTINGS_PATH);
      });
      expectNothingSent();
    });

    it("asks when the save fails", async () => {
      const { leave, path } = await leaveWith(CHANGED);
      api("form.setMessage").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[event] Event not found")
      );

      leave();
      await screen.findByRole("alertdialog", { name: UNSAVED });
      press("Keep editing");

      await screen.findByText("Event not found");
      expect(path()).toBe(FORM_PATH);
      expect(textIn("Event description")).toBe(CHANGED);
    });
  });
});
