import type { FormItemView } from "@bmc/models/form-item";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, refusal, resetApi } from "../../../../../../../api-fake";
import { click } from "../../../../../../../click";
import { descriptions } from "../../../../../../../components/booking/question-queries";
import { pressEnter } from "../../../../../../../press-enter";
import { isDisabled } from "../../../../../../../settings-fixtures";
import { visibleText } from "../../../../../../../visible-text";
import { eventFixture } from "../../../-components/event-fixture";
import { EVENT_ID, settle, view } from "../form-page";
import {
  box,
  button,
  dialog,
  expectClosed,
  FORM_TAB,
  findDialog,
  IMPORT,
  IMPORT_GOOGLE,
  IMPORT_LINK,
  isTicked,
  openAddress,
  pressEscape,
  serveImports,
} from "./import-page";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../../api-fake")).apiFake
);

const LINK = "https://forms.office.com/r/AbC123xyZ9";
const FIELD = "Form link";
const READ = "Read form";
const READING = "Reading the form…";
const PASTE = "Paste the form's link";
const ADD = "Add to form";
const ANOTHER = "Choose another form";
const FROM_DRIVE = "Choose from Google Drive";
const CLOSED_OR_PRIVATE = /closed or private/iu;
const FORM_MESSAGE = "Event description";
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
  allowOther: false,
  description: "",
  kind: "short_text",
  label: "Student number",
  options: [],
  pattern: "",
  patternMessage: "",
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
  const page = await openAddress(IMPORT_LINK);
  await findDialog();
  await screen.findByRole("textbox", { name: FIELD });

  return page;
};

const field = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: FIELD });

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

  describe("the dialog", () => {
    it("waits for the form to load", async () => {
      const form = Promise.withResolvers<FormItemView[]>();
      api("form.get").mockReturnValue(form.promise);
      await openAddress(IMPORT_LINK);
      await settle();
      expect(screen.queryByRole("dialog")).toBeNull();

      form.resolve([view({ ...NUMBER, id: "itm_1", kind: "short_text" })]);

      await findDialog();
      screen.getByRole("button", {
        hidden: true,
        name: "Edit Student number",
      });
    });

    it.each(["excel", "", "1", "true", "%5B%22link%22%5D"])(
      "is not opened by ?import=%s, but still can be from there",
      async (value) => {
        await openAddress(`${FORM_TAB}?import=${value}`);

        const link = await screen.findByRole("link", { name: IMPORT });
        await settle();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.queryByRole("alert")).toBeNull();

        click(link);

        await findDialog();
      }
    );

    const WAYS_OUT: [string, () => void][] = [
      ["Cancel", () => click(button("Cancel"))],
      ["Close", () => click(button("Close"))],
      ["Escape", pressEscape],
    ];

    it.each(WAYS_OUT)(
      "is closed by %s on the link, which is empty the next time",
      async (_way, close) => {
        const page = await openPage();
        paste(LINK);

        close();

        await expectClosed(page);
        click(screen.getByRole("link", { name: IMPORT }));
        await findDialog();
        expect(field().value).toBe("");

        close();

        // The entry that opened it is replaced, not added to.
        await expectClosed(page, 2);
      }
    );

    it.each(WAYS_OUT)(
      "is closed by %s on the preview, adding nothing",
      async (_way, close) => {
        const page = await openPreview();

        close();

        await expectClosed(page);
        expect(api("form.import")).not.toHaveBeenCalled();
        click(screen.getByRole("link", { name: IMPORT }));
        await findDialog();
        expect(field().value).toBe("");
        expect(screen.queryByRole("checkbox")).toBeNull();
      }
    );

    it("stays closed when a form is read after closing it", async () => {
      const answer = Promise.withResolvers<object>();
      api("form.readLink").mockReturnValue(answer.promise);
      const page = await openPage();
      readLink();
      await screen.findByText(READING);
      click(button("Close"));
      await expectClosed(page);

      answer.resolve(importedForm());

      await expectClosed(page);
    });

    it.each(WAYS_OUT)(
      "cannot be closed by %s while questions are being added",
      async (_way, close) => {
        const save = Promise.withResolvers<FormItemView[]>();
        api("form.import").mockReturnValue(save.promise);
        const page = await openPreview();
        click(button(ADD));
        await waitFor(() => {
          expect(api("form.import")).toHaveBeenCalledOnce();
        });

        close();
        await settle();

        expect(page.router.state.location.href).toBe(IMPORT_LINK);
        expect(isTicked(box("Colour"))).toBe(true);

        save.resolve([]);
        await expectClosed(page);
        expect(toast.success).toHaveBeenCalledExactlyOnceWith(
          "Questions added"
        );
      }
    );

    it.each(WAYS_OUT)(
      "can be closed by %s again once adding has failed",
      async (_way, close) => {
        api("form.import").mockRejectedValue(
          refusal("NOT_FOUND", "[event] Event not found")
        );
        const page = await openPreview();
        click(button(ADD));
        await screen.findByRole("alert");
        await waitFor(() => {
          expect(isDisabled(button(ADD))).toBe(false);
        });

        close();

        await expectClosed(page);
      }
    );
  });

  describe("the link", () => {
    it("is asked for first, saying which one and how the form must be", async () => {
      await openPage();

      within(dialog()).getByRole("heading", { level: 2, name: IMPORT });
      button("Close");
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
      button("Cancel");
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

      expect(fromDrive()?.getAttribute("href")).toBe(IMPORT_GOOGLE);
      expect(visibleText(dialog())).toMatch(CLOSED_OR_PRIVATE);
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
      expect(visibleText(dialog())).not.toMatch(CLOSED_OR_PRIVATE);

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
      const pressed = within(dialog())
        .getAllByRole("button")
        .filter(isDisabled);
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
      expect(visibleText(dialog())).toContain("Red, Blue");
      const rows = within(
        screen.getByRole("list", { name: "Left out" })
      ).getAllByRole("listitem");
      expect(rows).toHaveLength(1);
      expect(rows[0]?.textContent).toContain(CV.label);
      expect(rows[0]?.textContent).toContain(CV.reason);
      button("Cancel");
    });

    it("says when nothing can be imported", async () => {
      await openPreview({ items: [], skipped: [CV] });

      screen.getByText("This form has no questions we can import.");
      button(ANOTHER);
      expect(screen.queryByRole("button", { name: ADD })).toBeNull();
    });

    it("adds what is ticked, says so and closes, with the questions on the form", async () => {
      serveImports();
      const page = await openPreview({ message: WELCOME });
      click(box("Student number"));

      click(button(ADD));

      await expectClosed(page);
      await screen.findByRole("button", { name: "Edit Colour" });
      expect(
        screen.queryByRole("button", { name: "Edit Student number" })
      ).toBeNull();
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
      expect(router.state.location.href).toBe(IMPORT_LINK);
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
