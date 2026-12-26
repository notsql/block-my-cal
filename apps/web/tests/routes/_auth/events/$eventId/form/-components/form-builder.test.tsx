import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import { neverSettles } from "../../../../../../cached-list";
import {
  aboutYou,
  diet,
  driver,
  experience,
  motivation,
  studentNumber,
  year,
} from "../../../../../../components/booking/form-fixture";
import {
  block,
  DETAILS,
  EVENT_ID,
  field,
  labels,
  openForm,
  openFormPage,
  pickAction,
  press,
  serveForm,
  view,
  waitForLabels,
} from "./form-page";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const INTRO =
  "What guests fill in when they book. Changes are live as soon as you save them.";

const FORM = [
  view(studentNumber({ required: true })),
  view(year()),
  view(aboutYou({ description: "So we can place you." })),
  view(motivation()),
  view(diet()),
  view(experience()),
  view(driver()),
];

describe("the Form tab", () => {
  beforeEach(() => {
    resetApi();
    toast.error.mockReset();
  });

  it("asks for the event's form", async () => {
    await openForm(FORM);

    screen.getByRole("heading", { level: 2, name: "Form" });
    screen.getByText(INTRO);
    screen.getByRole("button", { name: "Preview" });
    expect(api("form.get")).toHaveBeenCalledWith({ eventId: EVENT_ID });
  });

  it("can be edited by a host too", async () => {
    serveForm(FORM);
    await openFormPage("host");

    await screen.findByRole("button", { name: "Edit Student number" });
    screen.getByRole("button", { name: "Add section" });
  });

  it("shows a skeleton while the form loads", async () => {
    api("form.get").mockImplementation(neverSettles);
    await openFormPage();

    await waitFor(() => {
      expect(document.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(screen.queryByRole("region", { name: DETAILS })).toBeNull();
  });

  it("offers another try when the form cannot be loaded", async () => {
    serveForm(FORM);
    api("form.get").mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await openFormPage();

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await screen.findByRole("region", { name: DETAILS });
  });

  it("always asks for a name and email, which cannot be changed", async () => {
    await openForm([]);

    const details = within(block(DETAILS));
    details.getByText("Name");
    details.getByText("Email");
    expect(details.getAllByText("Always asked")).toHaveLength(2);
    expect(details.getAllByRole("button")).toEqual([
      details.getByRole("button", { name: "Add question to Your details" }),
    ]);
  });

  it("shows each section's questions in a block of its own, in order", async () => {
    await openForm(FORM);

    expect(labels()).toEqual([
      "Student number",
      "Year of study",
      "About you",
      "Why robotics?",
      "Dietary needs",
      "Experience",
      "Can you drive?",
    ]);
    const about = within(block("About you"));
    about.getByRole("heading", { name: "About you" });
    about.getByText("So we can place you.");
    about.getByRole("button", { name: "Edit About you" });
    about.getByRole("button", { name: "Edit Why robotics?" });
    about.getByRole("button", { name: "Edit Dietary needs" });
    about.getByRole("button", { name: "Add question to About you" });
    expect(
      about.queryByRole("button", { name: "Edit Can you drive?" })
    ).toBeNull();
    expect(
      about.queryByRole("button", { name: "Edit Student number" })
    ).toBeNull();
    within(block("Experience")).getByRole("button", {
      name: "Edit Can you drive?",
    });
  });

  it.each([
    [studentNumber, "Short answer"],
    [motivation, "Paragraph"],
    [year, "Choose one"],
    [diet, "Choose several"],
    [driver, "Yes or no"],
  ])("says what a question asks for (%#)", async (item, kind) => {
    await openForm([view(item())]);

    const details = block(DETAILS);
    within(details).getByText(item().label);
    within(details).getByText(kind);
    expect(within(details).queryByText("Required")).toBeNull();
    for (const option of item().options) {
      expect(details.textContent).toContain(option);
    }
  });

  it("says when a question is required", async () => {
    await openForm([view(driver({ required: true }))]);

    within(block(DETAILS)).getByText("Required");
  });

  it("offers each question and section its actions", async () => {
    await openForm(FORM);

    const itemsOf = async (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
      const menu = await screen.findByRole("menu");
      const items = within(menu)
        .getAllByRole("menuitem")
        .map(({ textContent }) => textContent);
      fireEvent.keyDown(menu, { key: "Escape" });
      await waitFor(() => {
        expect(screen.queryByRole("menu")).toBeNull();
      });

      return items;
    };

    expect(await itemsOf("Question actions, Year of study")).toEqual([
      "Duplicate",
      "Move up",
      "Move down",
      "Delete",
    ]);
    expect(await itemsOf("Section actions, About you")).toEqual([
      "Move up",
      "Move down",
      "Delete",
    ]);
  });

  it("duplicates a question directly after it", async () => {
    const original = view(
      diet({ description: "For the social.", required: true }),
      3
    );
    const { items } = await openForm([
      original,
      view(studentNumber()),
      view(aboutYou()),
    ]);

    await pickAction("Question actions, Dietary needs", "Duplicate");

    await waitForLabels([
      "Dietary needs",
      "Dietary needs",
      "Student number",
      "About you",
    ]);
    expect(api("form.create").mock.calls[0]?.[0]).toMatchObject({
      afterId: original.id,
      eventId: EVENT_ID,
    });
    const { answerCount: _count, id: _id, ...settings } = original;
    expect(items()[1]).toMatchObject(settings);
  });

  describe("deleting", () => {
    const askToDelete = async (menuName: string) => {
      await pickAction(menuName, "Delete");

      return await screen.findByRole("alertdialog");
    };

    it.each([
      [0, null],
      [1, "1 guest's answer will be deleted too."],
      [3, "3 guests' answers will be deleted too."],
    ])("a question with %i answers says so", async (count, warning) => {
      await openForm([view(studentNumber(), count), view(year())]);

      const dialog = await askToDelete("Question actions, Student number");

      within(dialog).getByRole("heading", {
        name: 'Delete "Student number"?',
      });
      expect(dialog.textContent).toContain("This can't be undone.");
      if (warning === null) {
        expect(dialog.textContent).not.toContain("answer");
      } else {
        expect(dialog.textContent).toContain(warning);
      }
      expect(api("form.remove")).not.toHaveBeenCalled();

      fireEvent.click(
        within(dialog).getByRole("button", { name: "Delete question" })
      );

      await waitForLabels(["Year of study"]);
      expect(api("form.remove").mock.calls).toEqual([
        [{ eventId: EVENT_ID, itemId: studentNumber().id }],
      ]);
    });

    it.each([
      ["a question", "Question actions, Student number", "Keep question"],
      ["a section", "Section actions, About you", "Keep section"],
    ])("can leave %s after all", async (_case, menuName, keep) => {
      await openForm(FORM);
      const before = labels();

      await askToDelete(menuName);
      press(keep);

      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
      expect(labels()).toEqual(before);
      expect(api("form.remove")).not.toHaveBeenCalled();
    });

    it.each([
      ["with answers", 2, true],
      ["without answers", 0, false],
    ])(
      "a section takes its questions along, %s",
      async (_case, answers, warns) => {
        await openForm([
          view(studentNumber(), 5),
          view(aboutYou()),
          view(motivation()),
          view(diet(), answers),
          view(experience()),
        ]);

        const dialog = await askToDelete("Section actions, About you");

        within(dialog).getByRole("heading", {
          name: 'Delete "About you" and its questions?',
        });
        expect(dialog.textContent).toContain(
          "Its 2 questions will be deleted."
        );
        expect(
          dialog.textContent.includes(
            "Guests' answers to them will be deleted too."
          )
        ).toBe(warns);

        fireEvent.click(
          within(dialog).getByRole("button", { name: "Delete section" })
        );

        await waitForLabels(["Student number", "Experience"]);
        expect(api("form.remove").mock.calls).toEqual([
          [{ eventId: EVENT_ID, itemId: aboutYou().id }],
        ]);
      }
    );

    it("an empty section mentions no questions", async () => {
      await openForm([view(aboutYou()), view(experience()), view(driver())]);

      const dialog = await askToDelete("Section actions, About you");

      within(dialog).getByRole("heading", { name: 'Delete "About you"?' });
      expect(dialog.textContent).not.toContain("question");
    });
  });

  describe("the preview", () => {
    const openPreview = async () => {
      press("Preview");

      return await screen.findByRole("dialog", { name: "Preview" });
    };

    it("shows what guests see, block by block", async () => {
      await openForm(FORM);

      const preview = await openPreview();
      const inPreview = within(preview);

      inPreview.getByText("Guests see each section as its own step.");
      inPreview.getByRole("textbox", { name: "Name" });
      inPreview.getByRole("textbox", { name: "Email" });
      inPreview.getByRole("heading", { name: "About you" });
      inPreview.getByText("So we can place you.");
      inPreview.getByRole("heading", { name: "Experience" });
      const places = [
        "Email",
        "Student number",
        "Year of study",
        "So we can place you.",
        "Why robotics?",
        "Dietary needs",
        "Experience",
        "Can you drive?",
      ].map((text) => preview.textContent.indexOf(text));
      expect(places).not.toContain(-1);
      expect(places).toEqual(places.toSorted((a, b) => a - b));
    });

    it("can be tried out, and saves nothing", async () => {
      await openForm(FORM);
      const inPreview = within(await openPreview());

      const name = inPreview.getByRole("textbox", { name: "Name" });
      fireEvent.change(name, { target: { value: "Grace" } });
      fireEvent.click(inPreview.getByRole("radio", { name: "Second" }));
      fireEvent.click(inPreview.getByRole("checkbox", { name: "Vegan" }));

      expect(name).toHaveProperty("value", "Grace");
      inPreview.getByRole("radio", { checked: true, name: "Second" });
      inPreview.getByRole("checkbox", { checked: true, name: "Vegan" });
      for (const change of ["create", "update", "move", "remove"]) {
        expect(api(`form.${change}`)).not.toHaveBeenCalled();
      }
    });
  });

  it("keeps the typed question and says why when it cannot be saved", async () => {
    await openForm(FORM);
    api("form.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[form] Question not found")
    );
    press("Edit Student number");
    fireEvent.change(field("Question"), { target: { value: "Matric number" } });

    press("Save");

    await screen.findByText("Question not found");
    expect(field("Question")).toHaveProperty("value", "Matric number");
  });
});
