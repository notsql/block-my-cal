import type { FormItemView } from "@bmc/models/form-item";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/_auth/events/$eventId/form/import/index";

import { api, refusal, resetApi } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
import { descriptions } from "../../../../../../components/booking/question-queries";
import { openRoute } from "../../../../../../open-routes";
import { pressEnter } from "../../../../../../press-enter";
import {
  isDisabled,
  queryClientWithoutRetries,
} from "../../../../../../settings-fixtures";
import { visibleText } from "../../../../../../visible-text";
import { eventFixture } from "../../-components/event-fixture";
import { settle } from "../-components/form-page";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const EVENT_ID = "evt_01jh0000000000000000000000";
const FORM_TAB = `/events/${EVENT_ID}/form`;
const ADDRESS = `${FORM_TAB}/import`;
const LINK = "https://forms.office.com/r/AbC123xyZ9";
const FIELD = "Form link";
const READ = "Read form";
const READING = "Reading the form…";
const PASTE = "Paste the form's link";
const ADD = "Add to form";
const ANOTHER = "Choose another form";
const FROM_DRIVE = "Choose from Google Drive";
const CLOSED_OR_PRIVATE = /closed or private/iu;
const FORM_MESSAGE = "Form message";
const WELCOME = "Welcome to the club!";
const CLOSED =
  "This form is closed, so Microsoft won't show its questions. Reopen it, then try again.";
const PASTE_THE_LINK = /paste the link/iu;
const FILL_IN = /fill in/iu;
const GOOGLE_FORMS = /Google Forms/u;
const MICROSOFT_FORMS = /Microsoft Forms/u;
const OPEN = /\bopen\b/iu;
const ANYONE = /anyone/iu;

const NUMBER = {
  description: "",
  kind: "short_text",
  label: "Student number",
  options: [],
  pattern: "",
  required: false,
};
const COLOUR = {
  ...NUMBER,
  kind: "single_choice",
  label: "Colour",
  options: ["Red", "Blue"],
};
const CV = { label: "Your CV", reason: "File uploads aren't supported" };

const importedForm = (form: object = {}) => ({
  items: [NUMBER, COLOUR],
  message: "",
  skipped: [],
  title: "Club sign-up",
  ...form,
});

const openPage = async () => {
  const page = await openRoute({
    address: ADDRESS,
    blank: ["/events/$eventId", "/events/$eventId/form"],
    id: "/_auth/events/$eventId/form/import/",
    path: "/events/$eventId/form/import/",
    queryClient: queryClientWithoutRetries(),
    route: Route,
  });
  await screen.findByRole("textbox", { name: FIELD });

  return page;
};

const field = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: FIELD });

const button = (name: string) => screen.getByRole("button", { name });

const box = (name: string) => screen.getByRole("checkbox", { name });

const isTicked = (control: HTMLElement) =>
  control.getAttribute("aria-checked") === "true";

const paste = (link: string) => {
  fireEvent.change(field(), { target: { value: link } });
};

const readLink = (link = LINK) => {
  paste(link);
  click(button(READ));
};

const openPreview = async (form?: object, link = LINK) => {
  api("form.readLink").mockResolvedValue(importedForm(form));
  const page = await openPage();
  readLink(link);
  await screen.findByRole("heading", { level: 3, name: "Club sign-up" });

  return page;
};

const expectRead = (link: string) => {
  expect(api("form.readLink")).toHaveBeenLastCalledWith({
    eventId: EVENT_ID,
    url: link,
  });
};

describe("importing from a link", () => {
  beforeEach(() => {
    resetApi();
    api("event.get").mockResolvedValue(eventFixture());
    toast.error.mockReset();
    toast.success.mockReset();
  });

  it("is only rendered in the browser", () => {
    expect(Route.options.ssr).toBe(false);
  });

  describe("the link", () => {
    it("is asked for first, saying which one and how the form must be", async () => {
      await openPage();

      screen.getByRole("heading", { level: 2, name: "Import questions" });
      expect(field().value).toBe("");
      const help = descriptions(field())
        .map(({ textContent }) => textContent)
        .join(" ");
      for (const said of [
        PASTE_THE_LINK,
        FILL_IN,
        GOOGLE_FORMS,
        MICROSOFT_FORMS,
        OPEN,
        ANYONE,
      ]) {
        expect(help).toMatch(said);
      }
      expect(isDisabled(button(READ))).toBe(false);
      expect(
        screen.getByRole("link", { name: "Cancel" }).getAttribute("href")
      ).toBe(FORM_TAB);
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(api("form.readLink")).not.toHaveBeenCalled();
    });

    it("cannot be left empty", async () => {
      await openPage();

      click(button(READ));

      await screen.findByText(PASTE);
      expect(field().getAttribute("aria-invalid")).toBe("true");
      await settle();
      expect(api("form.readLink")).not.toHaveBeenCalled();
    });

    it.each([
      "https://forms.gle/AbC123xyZ9",
      "https://docs.google.com/forms/d/e/form-1/viewform",
      LINK,
    ])(
      "is sent as it was pasted, whichever service it is: %s",
      async (link) => {
        await openPreview(undefined, link);

        expect(api("form.readLink")).toHaveBeenCalledOnce();
        expectRead(link);
      }
    );

    it("can be sent with Enter", async () => {
      api("form.readLink").mockResolvedValue(importedForm());
      await openPage();
      paste(LINK);

      pressEnter(field());

      await screen.findByRole("checkbox", { name: "Student number" });
      expect(api("form.readLink")).toHaveBeenCalledOnce();
      expectRead(LINK);
    });
  });

  describe("the way to Google Drive", () => {
    const fromDrive = () => screen.queryByRole("link", { name: FROM_DRIVE });

    it("is a link beside the field, saying which forms it also reads", async () => {
      await openPage();

      expect(fromDrive()?.getAttribute("href")).toBe(`${ADDRESS}/google`);
      expect(visibleText(document.body)).toMatch(CLOSED_OR_PRIVATE);
    });

    it("is still there when a form could not be read", async () => {
      api("form.readLink").mockRejectedValue(
        refusal("CONFLICT", `[form] ${CLOSED}`)
      );
      await openPage();

      readLink();

      await screen.findByRole("alert");
      expect(fromDrive()).not.toBeNull();
    });

    it("is not with the preview, and is back with the field", async () => {
      await openPreview();
      expect(fromDrive()).toBeNull();
      expect(visibleText(document.body)).not.toMatch(CLOSED_OR_PRIVATE);

      click(button(ANOTHER));

      await screen.findByRole("textbox", { name: FIELD });
      expect(fromDrive()).not.toBeNull();
    });
  });

  describe("reading the form", () => {
    it("says so, and cannot be started twice", async () => {
      const answer = Promise.withResolvers<object>();
      api("form.readLink").mockReturnValue(answer.promise);
      await openPage();

      readLink();

      await screen.findByText(READING);
      // Its text may be what says that it is reading.
      const pressed = screen.getAllByRole("button").filter(isDisabled);
      expect(pressed).toHaveLength(1);
      for (const control of pressed) {
        click(control);
      }
      await settle();
      expect(api("form.readLink")).toHaveBeenCalledOnce();
      expectRead(LINK);

      answer.resolve(importedForm());

      await screen.findByRole("checkbox", { name: "Student number" });
      expect(screen.queryByText(READING)).toBeNull();
      expect(screen.queryByRole("textbox", { name: FIELD })).toBeNull();
    });

    it("says why it failed, and keeps the link to try again", async () => {
      api("form.readLink").mockRejectedValueOnce(
        refusal("CONFLICT", `[form] ${CLOSED}`)
      );
      await openPage();

      readLink();

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(CLOSED);
      expect(field().value).toBe(LINK);
      await waitFor(() => {
        expect(isDisabled(button(READ))).toBe(false);
      });
      api("form.readLink").mockResolvedValue(importedForm());

      click(button(READ));

      await screen.findByRole("checkbox", { name: "Student number" });
      expect(screen.queryByRole("alert")).toBeNull();
      expect(api("form.readLink")).toHaveBeenCalledTimes(2);
      expectRead(LINK);
    });

    it("can be tried with another link when it failed", async () => {
      const other = "https://forms.office.com/r/Other12345";
      api("form.readLink").mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] We couldn't find that form.")
      );
      await openPage();
      readLink();
      await screen.findByRole("alert");
      await waitFor(() => {
        expect(isDisabled(button(READ))).toBe(false);
      });
      api("form.readLink").mockResolvedValue(importedForm());

      readLink(other);

      await screen.findByRole("checkbox", { name: "Student number" });
      expectRead(other);
    });

    it("has something to say when the error does not", async () => {
      api("form.readLink").mockRejectedValue(refusal("BAD_GATEWAY", "[form] "));
      await openPage();

      readLink();

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe("We couldn't read that form.");
    });
  });

  describe("the preview", () => {
    it("lists the message and every question, ticked, and what was left out", async () => {
      await openPreview({ message: WELCOME, skipped: [CV] });

      const boxes = screen.getAllByRole("checkbox");
      expect(boxes).toEqual([
        box(FORM_MESSAGE),
        box("Student number"),
        box("Colour"),
      ]);
      expect(boxes.every(isTicked)).toBe(true);
      expect(visibleText(document.body)).toContain("Red, Blue");
      const rows = within(
        screen.getByRole("list", { name: "Left out" })
      ).getAllByRole("listitem");
      expect(rows).toHaveLength(1);
      expect(rows[0]?.textContent).toContain(CV.label);
      expect(rows[0]?.textContent).toContain(CV.reason);
      expect(
        screen.getByRole("link", { name: "Cancel" }).getAttribute("href")
      ).toBe(FORM_TAB);
    });

    it("says when nothing can be imported", async () => {
      await openPreview({ items: [], skipped: [CV] });

      screen.getByText("This form has no questions we can import.");
      button(ANOTHER);
      expect(screen.queryByRole("button", { name: ADD })).toBeNull();
    });

    it("adds what is ticked, says so and goes back to the Form tab", async () => {
      const { router } = await openPreview({ message: WELCOME });
      click(box("Student number"));

      click(button(ADD));

      await waitFor(() => {
        expect(router.state.location.pathname).toBe(FORM_TAB);
      });
      expect(router.history.length).toBe(1);
      expect(api("form.import")).toHaveBeenCalledExactlyOnceWith({
        eventId: EVENT_ID,
        items: [COLOUR],
        message: WELCOME,
        title: "Club sign-up",
      });
      expect(toast.success).toHaveBeenCalledExactlyOnceWith("Questions added");
    });

    it("stays, with its ticks, when adding fails", async () => {
      const save = Promise.withResolvers<FormItemView[]>();
      api("form.import").mockReturnValue(save.promise);
      const { router } = await openPreview();
      click(box("Colour"));
      click(button(ADD));

      save.reject(refusal("NOT_FOUND", "[event] Event not found"));

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe("Event not found");
      expect(router.state.location.pathname).toBe(ADDRESS);
      expect(isTicked(box("Student number"))).toBe(true);
      expect(isTicked(box("Colour"))).toBe(false);
    });

    it("can be swapped for another form's, from an empty link", async () => {
      const other = "https://forms.office.com/r/Other12345";
      await openPreview();
      click(box("Colour"));

      click(button(ANOTHER));

      await screen.findByRole("textbox", { name: FIELD });
      expect(field().value).toBe("");
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("checkbox")).toBeNull();
      api("form.readLink").mockResolvedValue(
        importedForm({ items: [COLOUR], title: "Other form" })
      );

      readLink(other);

      await screen.findByRole("heading", { level: 3, name: "Other form" });
      expect(screen.getAllByRole("checkbox")).toEqual([box("Colour")]);
      expect(isTicked(box("Colour"))).toBe(true);
      expectRead(other);
    });
  });
});
