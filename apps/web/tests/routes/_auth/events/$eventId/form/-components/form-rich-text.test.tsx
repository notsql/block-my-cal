import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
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
} from "../../../../../../components/booking/message-shape";
import { descriptions } from "../../../../../../components/booking/question-queries";
import {
  openLinkDialog,
  saveLink,
  typeUrl,
  urlField,
  waitForNoDialog,
} from "../../../../../../components/form/link-dialog";
import {
  insertText,
  placeCaret,
  selectLine,
} from "../../../../../../rich-text";
import {
  block,
  button,
  clickAway,
  EVENT_ID,
  editor,
  expectNothingSent,
  field,
  openForm,
  press,
  settle,
  tabTo,
  textIn,
  type,
  view,
  waitForClosedEditor,
  waitForFocus,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const BUTTONS = ["Bold", "Italic", "Bulleted list", "Numbered list", "Link"];
const ADDRESS = "https://example.com/apply";
const TEXT = "Bring your card.";
const TOO_LONG = "Keep the description under 2001 characters";
// Shown to guests as it always was, though an editor may write it otherwise.
const ODD = "* __Bring__ your\n* _card_\n\n\n\nThanks\nBye";
const FORMATTED = "**Bring** your\n- [card](https://example.com/apply)";

// What can be edited with formatting: what is there already, and how it is saved.
const PLACES = [
  {
    name: "Event description",
    opener: "Edit event description",
    procedure: "form.setMessage",
  },
  { name: "Description", opener: "Edit About you", procedure: "form.update" },
] as const;

const openAll = async (text: string) => {
  const { items, message } = await openForm(
    [
      view(studentNumber()),
      view(driver()),
      view(aboutYou({ description: text })),
    ],
    { formMessage: text }
  );

  return {
    items,
    saved: (name: (typeof PLACES)[number]["name"]) =>
      name === "Event description" ? message() : items().at(-1)?.description,
  };
};

const pressEscape = (target: Element) => {
  fireEvent.keyDown(target, { code: "Escape", key: "Escape" });
};

// Opens an editor once it has put focus where it starts.
const openEditor = async (opener: string) => {
  const start =
    opener === "Edit event description" ? "Event description" : "Section title";
  press(opener);
  await waitForFocus(() => field(start));
};

describe("editing formatted text in the form", () => {
  beforeEach(() => {
    resetApi();
  });

  describe.each(PLACES)("$name", ({ name, opener, procedure }) => {
    it("is not left or saved by its buttons", async () => {
      const { saved } = await openAll(TEXT);
      await openEditor(opener);
      expect(
        within(editor())
          .getAllByRole("button")
          .map((control) => control.getAttribute("aria-label"))
          .filter(Boolean)
      ).toEqual(BUTTONS);
      selectLine(field(name));

      for (const format of ["Bold", "Italic", "Bulleted list"]) {
        press(format);
        // biome-ignore lint/performance/noAwaitInLoops: one click after another.
        await settle();
      }

      expect(document.activeElement).toBe(field(name));
      expectNothingSent();

      clickAway();
      await waitForClosedEditor();
      expect(api(procedure)).toHaveBeenCalledOnce();
      expect(guestShape(saved(name) ?? "")).toEqual([
        "- [bold, italic: Bring] [bold, italic: your] [bold, italic: card.]",
      ]);
    });

    it("sends nothing when unchanged", async () => {
      const { saved } = await openAll(ODD);
      await openEditor(opener);
      expect(editorShape(field(name))).toEqual(guestShape(ODD));
      placeCaret(field(name), "start");
      await settle();

      clickAway();

      await waitForClosedEditor();
      expectNothingSent();
      expect(saved(name)).toBe(ODD);
    });

    it("stays open on Enter, and closes unsaved on Escape", async () => {
      const { saved } = await openAll(TEXT);
      await openEditor(opener);
      placeCaret(field(name), "end");

      fireEvent.keyDown(field(name), { code: "Enter", key: "Enter" });
      insertText(field(name), "Thanks");
      await settle();
      expect(editorShape(field(name))).toEqual([TEXT, "Thanks"]);
      expectNothingSent();

      pressEscape(field(name));
      await waitForClosedEditor();
      await waitForFocus(() => button(opener));
      expectNothingSent();
      expect(saved(name)).toBe(TEXT);
    });

    it("is saved when Tab leaves the form, not on the way to its buttons", async () => {
      const { saved } = await openAll(TEXT);
      await openEditor(opener);
      type(name, "Bring a pen.");

      tabTo(button("Bold"), true);
      await settle();
      expectNothingSent();
      field(name);

      tabTo(button("Edit Student number"));
      await waitForClosedEditor();
      expect(api(procedure)).toHaveBeenCalledOnce();
      expect(guestShape(saved(name) ?? "")).toEqual(["Bring a pen."]);
    });

    it("keeps its formatting when a save fails", async () => {
      await openAll(FORMATTED);
      await openEditor(opener);
      placeCaret(field(name), "end");
      insertText(field(name), " today");
      const shown = editorShape(field(name));
      api(procedure).mockRejectedValueOnce(
        refusal("NOT_FOUND", "[form] It has gone")
      );

      clickAway();

      await screen.findByText("It has gone");
      expect(shown.join("\n")).toContain("today");
      expect(editorShape(field(name))).toEqual(shown);
    });

    describe("while its link dialog is open", () => {
      const openLinking = async () => {
        const page = await openAll(TEXT);
        await openEditor(opener);
        type(name, "Apply");
        selectLine(field(name));
        const dialog = await openLinkDialog();
        expect(editor().contains(dialog)).toBe(false);

        return { ...page, dialog };
      };

      it("stays open and unsaved, then has the link", async () => {
        const { dialog, saved } = await openLinking();
        click(dialog);
        typeUrl(dialog, "example");
        await settle();
        expect(textIn(name)).toBe("Apply");
        expectNothingSent();

        await saveLink(dialog, ADDRESS);
        await waitForNoDialog();
        await settle();

        const linked = [`[link ${ADDRESS}: Apply]`];
        expect(editorShape(field(name))).toEqual(linked);
        expectNothingSent();

        clickAway();
        await waitForClosedEditor();
        expect(api(procedure)).toHaveBeenCalledOnce();
        expect(guestShape(saved(name) ?? "")).toEqual(linked);
      });

      it("loses only the dialog on Escape", async () => {
        const { dialog } = await openLinking();
        act(() => {
          urlField(dialog).focus();
        });

        pressEscape(urlField(dialog));

        await waitForNoDialog();
        await settle();
        expect(textIn(name)).toBe("Apply");
        expectNothingSent();
      });
    });
  });

  it("is saved in a new section only by its own button", async () => {
    const { items } = await openForm([]);
    press("Add section");
    type("Section title", "Logistics");
    type("Description", TEXT);
    selectLine(field("Description"));
    press("Bold");
    await saveLink(await openLinkDialog(), ADDRESS);

    clickAway();
    await settle();
    expectNothingSent();
    field("Description");

    press("Add section");
    await waitForClosedEditor();
    expect(api("form.create")).toHaveBeenCalledOnce();
    expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
      eventId: EVENT_ID,
      kind: "section",
      label: "Logistics",
    });
    expect(guestShape(items()[0]?.description ?? "")).toEqual([
      `[bold, link ${ADDRESS}: Bring] [bold, link ${ADDRESS}: your] [bold, link ${ADDRESS}: card.]`,
    ]);
  });

  it("returns to a description that is too long, counting its formatting", async () => {
    await openAll(TEXT);
    await openEditor("Edit About you");
    type("Description", "a".repeat(1998));
    selectLine(field("Description"));
    press("Bold");

    clickAway();

    await screen.findByText(TOO_LONG);
    await waitForFocus(() => field("Description"));
    expect(field("Description").getAttribute("aria-invalid")).toBe("true");
    expectNothingSent();

    selectLine(field("Description"));
    press("Bold");
    clickAway();
    await waitForClosedEditor();
    expect(api("form.update")).toHaveBeenCalledOnce();
  });

  describe("a section's description, once closed", () => {
    it("is formatted, unlike a question's help text", async () => {
      await openForm([
        view(studentNumber({ description: "Bring **it**" })),
        view(aboutYou({ description: FORMATTED })),
      ]);

      screen.getByText("Bring **it**");
      const shown = getMessage("Bring your\ncard", block("About you"));
      expect(
        [...shown.querySelectorAll<HTMLElement>("strong, li, a")].map(
          (element) => visibleText(element)
        )
      ).toEqual(["Bring", "card", "card"]);
      expect(shown.closest(".text-muted-foreground")).not.toBeNull();
    });

    it("cannot be used, but describes the Edit button", async () => {
      await openForm([
        view(studentNumber()),
        view(aboutYou({ description: FORMATTED })),
        view(aboutYou({ id: "itm_01jh0000000000000000000029", label: "Bare" })),
      ]);

      const links = [...block("About you").querySelectorAll("a[href]")].filter(
        (link) => link.closest("[hidden]") === null
      );
      expect(links).toHaveLength(1);
      expect(links[0]?.closest("[inert]")).not.toBeNull();
      expect(button("Edit About you").closest("[inert]")).toBeNull();
      expect(
        descriptions(button("Edit About you"))
          .map((element) => visibleText(element).replace(/\s+/gu, " "))
          .join(" ")
      ).toBe("Bring your card");
      expect(descriptions(button("Edit Bare"))).toEqual([]);
    });
  });

  it("waits for a failed link to be put right, without saving", async () => {
    await openAll(TEXT);
    await openEditor("Edit event description");
    selectLine(field("Event description"));

    await saveLink(await openLinkDialog(), "javascript:alert(1)");

    await waitFor(() => {
      expect(editorShape(field("Event description"))).toEqual([TEXT]);
    });
    expectNothingSent();
  });
});
