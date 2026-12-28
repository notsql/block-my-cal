import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import { click, mouseDown, mouseUp } from "../../../../../../click";
import {
  aboutYou,
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { selectedOption } from "../../../../../../pick-select-option";
import { stubPhone } from "../../../../../../stub-phone";
import {
  block,
  button,
  clickAway,
  DETAILS,
  editor,
  enter,
  expectNothingSent,
  field,
  holdSave,
  isDisabled,
  openActions,
  openForm,
  press,
  settle,
  TIMES,
  tabTo,
  type,
  view,
  waitForClosedEditor,
  waitForFocus,
  waitForLabels,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const HINT = "Saves when you click away";
const NO_LABEL = "Enter a question or title";
const FORM = [view(studentNumber()), view(driver()), view(aboutYou())];
const SAVED = ["Matric number", "Can you drive?", "About you"];

const openChanged = async (label = "Matric number") => {
  const form = await openForm(FORM);
  press("Edit Student number");
  type("Question", label);

  return form;
};

const pressEscape = () => {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    code: "Escape",
    key: "Escape",
  });
};

const failOnce = () => {
  api("form.update").mockRejectedValueOnce(
    refusal("NOT_FOUND", "[form] Question not found")
  );
};

describe("saving an open question or section", () => {
  beforeEach(() => {
    resetApi();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["Edit Student number", "Edit About you"])(
    "has no button to save what is already there (%s)",
    async (opener) => {
      await openForm(FORM);
      press(opener);

      screen.getByText(HINT);
      for (const name of ["Save", "Add question", "Add section"]) {
        expect(within(editor()).queryByRole("button", { name })).toBeNull();
      }
    }
  );

  it("needs no Save button, and says so", async () => {
    await openChanged();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    screen.getByText(HINT);
    const letThrough = holdSave("form.update");

    clickAway();

    await screen.findByText("Saving…");
    expect(screen.queryByText(HINT)).toBeNull();
    letThrough();
    await waitForClosedEditor();
  });

  describe("on a phone", () => {
    beforeEach(stubPhone);

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const save = () => within(editor()).getByRole("button", { name: "Save" });

    it("saves and closes with a Save button", async () => {
      const { items } = await openChanged();
      expect(screen.queryByText(HINT)).toBeNull();
      const letThrough = holdSave("form.update");

      click(save());

      await waitFor(() => {
        expect(isDisabled(save())).toBe(true);
      });
      letThrough();
      await waitForClosedEditor();
      expect(items()[0]?.label).toBe("Matric number");
      expect(api("form.update")).toHaveBeenCalledOnce();
      await waitForFocus(() => button("Edit Matric number"));
    });

    it("only closes when nothing has changed", async () => {
      await openForm(FORM);
      press("Edit About you");

      click(save());

      await waitForClosedEditor();
      expectNothingSent();

      // Something new keeps its own button alone.
      press("Add section");
      within(editor()).getByRole("button", { name: "Add section" });
      expect(
        within(editor()).queryByRole("button", { name: "Save" })
      ).toBeNull();
    });

    it("stays open with a problem", async () => {
      await openChanged(" ");

      click(save());

      await screen.findByText(NO_LABEL);
      editor();
      expectNothingSent();
    });
  });

  describe("by clicking away", () => {
    it.each([
      ["the page heading", () => screen.getByRole("heading", { name: "Form" })],
      ["the blank page", () => document.body],
      ["a row that is always asked", () => screen.getByText("Email")],
      ["the times guests pick", () => block(TIMES)],
    ])("saves and closes (%s)", async (_case, target) => {
      const { items } = await openChanged();

      click(target());

      await waitForLabels(SAVED);
      await waitFor(() => {
        expect(screen.getByRole("status").textContent).toBe("Saved");
      });
      expect(items()[0]?.label).toBe("Matric number");
      expect(api("form.update")).toHaveBeenCalledOnce();
      // Focus is not pulled back to the row.
      expect(document.activeElement).toBe(document.body);
    });

    it.each(["Edit Student number", "Edit About you"])(
      "only closes when nothing has changed (%s)",
      async (opener) => {
        await openForm(FORM);
        press(opener);

        clickAway();

        await waitForClosedEditor();
        button(opener);
        expect(document.activeElement).toBe(document.body);
        expect(screen.getByRole("status").textContent).not.toBe("Saved");
        expectNothingSent();
      }
    );

    it("still opens a row's menu", async () => {
      const { items } = await openChanged();

      const menu = await openActions("Question actions, Can you drive?");

      await waitForClosedEditor();
      expect(items()[0]?.label).toBe("Matric number");
      expect(api("form.update")).toHaveBeenCalledOnce();
      expect(screen.getByRole("menu")).toBe(menu);
    });

    it.each([
      ["with changes", "Matric number"],
      ["with nothing changed", "Student number"],
      ["with a problem", " "],
    ])("keeps still until the button is let go, %s", async (_case, label) => {
      await openChanged(label);
      const question = field("Question");
      const target = button("Question actions, Can you drive?");

      mouseDown(target);
      await settle();
      expect(field("Question")).toBe(question);
      expect(screen.queryByText(NO_LABEL)).toBeNull();

      mouseUp(target);
      await screen.findByRole("menu");
      if (label === " ") {
        await screen.findByText(NO_LABEL);
      } else {
        await waitForClosedEditor();
      }
    });

    it("is not done by picking a type", async () => {
      await openChanged();

      click(screen.getByRole("combobox", { name: "Type" }));
      const list = await screen.findByRole("listbox");
      click(within(list).getByRole("option", { name: "Paragraph" }));
      await waitFor(() => {
        expect(screen.queryByRole("listbox")).toBeNull();
      });
      await settle();

      expect(await selectedOption("Type")).toBe("Paragraph");
      expect(field("Question")).toHaveProperty("value", "Matric number");
      expectNothingSent();

      clickAway();
      await waitForLabels(SAVED);
      expect(api("form.update").mock.calls[0]?.[0]).toMatchObject({
        kind: "long_text",
        label: "Matric number",
      });
    });

    it("is not done by a press that began in the editor", async () => {
      await openChanged();
      const question = field("Question");

      mouseDown(question);
      mouseUp(screen.getByRole("heading", { name: "Form" }), question);
      await settle();

      expect(field("Question")).toBe(question);
      expectNothingSent();

      clickAway();
      await waitForLabels(SAVED);
    });
  });

  describe("from the keyboard", () => {
    it.each([
      ["Edit Student number", "Question", "form.update"],
      ["Edit About you", "Section title", "form.update"],
      ["Add question to Your details", "Question", "form.create"],
      ["Add section", "Section title", "form.create"],
    ])(
      "saves on Enter, back to its Edit button (%s)",
      async (opener, name, procedure) => {
        await openForm(FORM);
        press(opener);
        type(name, "Shoe size");

        enter(name);

        await waitForFocus(() => button("Edit Shoe size"));
        await waitForClosedEditor();
        expect(api(procedure)).toHaveBeenCalledOnce();
      }
    );

    it.each([
      {
        edited: "Student number",
        key: "Tab",
        saved: ["Shoe size", "Can you drive?", "About you"],
        shiftKey: false,
        to: "Edit Can you drive?",
      },
      {
        edited: "Can you drive?",
        key: "Shift+Tab",
        saved: ["Student number", "Shoe size", "About you"],
        shiftKey: true,
        to: "Question actions, Student number",
      },
    ])("saves when $key leaves the editor", async (step) => {
      await openForm(FORM);
      press(`Edit ${step.edited}`);
      type("Question", "Shoe size");

      tabTo(button("Cancel"));
      await settle();
      expectNothingSent();

      tabTo(button(step.to), step.shiftKey);

      await waitForLabels(step.saved);
      expect(document.activeElement).toBe(button(step.to));
      expect(api("form.update")).toHaveBeenCalledOnce();
    });

    it("only closes when Tab leaves it unchanged", async () => {
      await openForm(FORM);
      press("Edit Student number");

      tabTo(button("Edit Can you drive?"));

      await waitForClosedEditor();
      expect(document.activeElement).toBe(button("Edit Can you drive?"));
      expectNothingSent();
    });

    it("does nothing when the browser window loses focus", async () => {
      await openChanged();
      const question = field("Question");
      await waitForFocus(() => question);

      // The field is told it lost focus, yet stays the page's active element.
      const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(false);
      fireEvent.blur(question);
      fireEvent.blur(window);
      await settle();
      expect(field("Question")).toBe(question);
      expectNothingSent();

      hasFocus.mockReturnValue(true);
      fireEvent.focus(window);
      fireEvent.focus(question);
      clickAway();
      await waitForLabels(SAVED);
    });
  });

  describe("with a problem", () => {
    it("stays open, at the problem", async () => {
      await openChanged(" ");

      clickAway();

      await screen.findByText(NO_LABEL);
      await waitForFocus(() => field("Question"));
      expectNothingSent();
    });

    it("leaves focus in the menu opened", async () => {
      await openChanged(" ");

      const menu = await openActions("Question actions, Can you drive?");

      await screen.findByText(NO_LABEL);
      await waitFor(() => {
        expect(menu.contains(document.activeElement)).toBe(true);
      });
      await settle();
      expect(menu.contains(document.activeElement)).toBe(true);
      expectNothingSent();
    });

    it("leaves focus where Tab took it", async () => {
      await openChanged(" ");

      tabTo(button("Edit Can you drive?"));

      await screen.findByText(NO_LABEL);
      await settle();
      expect(document.activeElement).toBe(button("Edit Can you drive?"));
      field("Question");
      expectNothingSent();
    });
  });

  it.each([
    ["another click away", clickAway],
    ["Enter", () => enter("Question")],
  ])("tries a failed save again on %s", async (_case, again) => {
    await openChanged();
    failOnce();

    clickAway();
    await screen.findByText("Question not found");
    expect(field("Question")).toHaveProperty("value", "Matric number");
    expect(screen.getByRole("status").textContent).not.toBe("Saved");

    again();
    await waitForLabels(SAVED);
    expect(api("form.update")).toHaveBeenCalledTimes(2);
  });

  it("sends one request however often it is asked", async () => {
    const { items } = await openForm(FORM);
    press("Edit Student number");
    type("Question", "Shoe size");
    const letThrough = holdSave("form.update");

    clickAway();
    await waitFor(() => {
      expect(api("form.update")).toHaveBeenCalledOnce();
    });
    clickAway();
    enter("Question");
    click(within(block(DETAILS)).getByText("Email"));
    await settle();
    letThrough();

    await waitForClosedEditor();
    await screen.findByRole("button", { name: "Edit Shoe size" });
    expect(api("form.update")).toHaveBeenCalledOnce();
    expect(items().filter(({ label }) => label === "Shoe size")).toHaveLength(
      1
    );
  });

  describe("Escape", () => {
    it.each([
      ["Edit Student number", "Question"],
      ["Edit About you", "Section title"],
      ["Add question to Your details", "Question"],
      ["Add section", "Section title"],
    ])("discards, as Cancel does (%s)", async (opener, name) => {
      await openForm(FORM);
      press(opener);
      await waitForFocus(() => field(name));
      type(name, "Shoe size");

      pressEscape();

      await waitForFocus(() => button(opener));
      await waitForClosedEditor();
      await waitForLabels(["Student number", "Can you drive?", "About you"]);
      expectNothingSent();
    });

    it("only closes the list of types when that is open", async () => {
      await openChanged();
      click(screen.getByRole("combobox", { name: "Type" }));
      const list = await screen.findByRole("listbox");
      await waitFor(() => {
        expect(list.contains(document.activeElement)).toBe(true);
      });

      pressEscape();

      await waitFor(() => {
        expect(screen.queryByRole("listbox")).toBeNull();
      });
      await waitForFocus(() => screen.getByRole("combobox", { name: "Type" }));
      expect(field("Question")).toHaveProperty("value", "Matric number");

      pressEscape();
      await waitForClosedEditor();
      expectNothingSent();
    });
  });
});
