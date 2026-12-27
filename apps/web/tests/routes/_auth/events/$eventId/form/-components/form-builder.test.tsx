import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
import { getMessage } from "../../../../../../components/booking/message-queries";
import { visibleText } from "../../../../../../visible-text";
import { handles, stubFinePointer } from "./drag";
import {
  block,
  button,
  clickAway,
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

// What guests see of a question in the details, which cannot be used here.
const guestView = (label: string): HTMLElement => {
  const guest = within(block(DETAILS))
    .getByText(label)
    .closest<HTMLElement>("[inert]");

  if (guest === null) {
    throw new Error(`"${label}" is not inside an inert element`);
  }

  return guest;
};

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

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks for the event's form", async () => {
    await openForm(FORM);

    screen.getByRole("heading", { level: 2, name: "Form" });
    screen.getByText("Guests see each section as a new step.");
    expect(screen.queryByRole("button", { name: "Preview" })).toBeNull();
    expect(api("form.get")).toHaveBeenCalledWith({ eventId: EVENT_ID });
  });

  it("can be edited by a host too", async () => {
    serveForm(FORM);
    await openFormPage({ role: "host" });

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
    for (const label of ["Name", "Email"]) {
      const input = details.getByRole("textbox", {
        name: (name) => name.startsWith(label),
      });
      details.getByText(label);
      expect(input.tagName).toBe("INPUT");
      expect(input).toHaveProperty("value", "");
      expect(input.closest("[inert]")).not.toBeNull();
    }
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
    const heading = about.getByRole("heading", { name: "About you" });
    expect(heading.closest("button, [inert]")).toBeNull();
    getMessage("So we can place you.", block("About you"));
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
    [studentNumber, "Short answer", "textbox", "INPUT"],
    [motivation, "Paragraph", "textbox", "TEXTAREA"],
  ] as const)(
    "shows a text question as guests see it, unusable (%#)",
    async (item, kind, role, tag) => {
      await openForm([view(item({ description: "In a few words." }))]);

      const guest = guestView(item().label);
      const control = within(guest).getByRole(role, {
        hidden: true,
        name: (name) => name.startsWith(item().label),
      });
      within(guest).getByText("(optional)");
      expect(control.tagName).toBe(tag);
      within(guest).getByText("In a few words.");
      expect(visibleText(block(DETAILS))).not.toContain(kind);
    }
  );

  it.each([
    [year, "Choose one", "radio", ["First", "Second", "Third"]],
    [diet, "Choose several", "checkbox", ["Vegan", "Halal", "No nuts"]],
    [driver, "Yes or no", "radio", ["Yes", "No"]],
  ] as const)(
    "shows a question's choices as guests see them, unusable (%#)",
    async (item, kind, role, choices) => {
      await openForm([view(item())]);

      const guest = guestView(item().label);
      within(guest).getByText("(optional)");
      // Each choice also has a native input of its own, hidden from everyone.
      const shown = (name?: string) =>
        within(guest)
          .getAllByRole(role, { hidden: true, name })
          .filter((choice) => choice.getAttribute("aria-hidden") !== "true");
      expect(shown()).toHaveLength(choices.length);
      for (const choice of choices) {
        expect(shown(choice)).toHaveLength(1);
        // Not listed a second time.
        expect(within(block(DETAILS)).getAllByText(choice)).toHaveLength(1);
      }
      expect(visibleText(block(DETAILS))).not.toContain(kind);
    }
  );

  it("marks a required question only by leaving out (optional)", async () => {
    await openForm([view(studentNumber({ required: true }))]);

    within(guestView("Student number")).getByRole("textbox", {
      hidden: true,
      name: "Student number",
    });
    const seen = visibleText(block(DETAILS));
    expect(seen).not.toContain("(optional)");
    expect(seen).not.toContain("Required");
  });

  it.each([
    [studentNumber({ required: true }), "Short answer, required"],
    [motivation(), "Paragraph, optional"],
    [driver({ required: true }), "Yes or no, required"],
    [year(), "Choose one, optional. Options: First, Second, Third"],
    [
      diet({ description: "For the social.", required: true }),
      "Choose several, required. For the social. Options: Vegan, Halal, No nuts",
    ],
    [
      year({ description: "Pick your year" }),
      "Choose one, optional. Pick your year. Options: First, Second, Third",
    ],
  ])(
    "describes a question on its Edit button (%#)",
    async (item, description) => {
      await openForm([view(item)]);

      const edit = screen.getByRole("button", {
        description,
        name: `Edit ${item.label}`,
      });

      expect(edit.closest("[inert]")).toBeNull();
    }
  );

  it("opens a row by its one Edit button, not by its other controls", async () => {
    stubFinePointer();
    await openForm([view(studentNumber()), view(aboutYou())]);

    for (const name of ["Edit Student number", "Edit About you"]) {
      const edit = button(name);
      expect(edit.tagName).toBe("BUTTON");
      // No pencil.
      expect(edit.querySelector("svg")).toBeNull();
    }

    for (const handle of handles()) {
      fireEvent.click(handle);
    }
    await pickAction("Section actions, About you", "Delete");
    await screen.findByRole("alertdialog");
    press("Keep section");
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    await pickAction("Question actions, Student number", "Duplicate");
    await waitForLabels(["Student number", "Student number", "About you"]);
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();

    press("Edit About you");
    expect(field("Section title")).toHaveProperty("value", "About you");
  });

  it("draws each Add button with an icon", async () => {
    await openForm(FORM);

    for (const heading of [DETAILS, "About you", "Experience"]) {
      const add = button(`Add question to ${heading}`);
      expect(add.querySelector("svg")).not.toBeNull();
      expect(visibleText(add)).toBe("Add question");
    }
    expect(button("Add section").querySelector("svg")).not.toBeNull();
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

  it("keeps the typed question and says why when it cannot be saved", async () => {
    await openForm(FORM);
    api("form.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[form] Question not found")
    );
    press("Edit Student number");
    fireEvent.change(field("Question"), { target: { value: "Matric number" } });

    clickAway();

    await screen.findByText("Question not found");
    expect(field("Question")).toHaveProperty("value", "Matric number");
  });
});
