import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  aboutYou,
  driver,
  studentNumber,
  year,
} from "../../../../../../components/booking/form-fixture";
import {
  block,
  button,
  clickAway,
  enter,
  expectNothingSent,
  field,
  holdSave,
  labels,
  openForm,
  press,
  type,
  view,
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

const FORM = [
  view(studentNumber()),
  view(driver()),
  view(year()),
  view(aboutYou()),
];

const openChanged = async (label = "Matric number") => {
  const form = await openForm(FORM);
  press("Edit Student number");
  type("Question", label);

  return form;
};

// Each way to another editor, with the field it starts at and what that holds.
const OTHERS = [
  ["Edit Can you drive?", "Question", "Can you drive?"],
  ["Edit About you", "Section title", "About you"],
  ["Add question to About you", "Question", ""],
  ["Add section", "Section title", ""],
] as const;

describe("moving on to another question or section", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each(OTHERS)(
    "saves the changes, then opens the one chosen (%s)",
    async (other, name, value) => {
      const { items } = await openChanged();

      press(other);

      await screen.findByRole("button", { name: "Edit Matric number" });
      await waitForFocus(() => field(name));
      expect(field(name)).toHaveProperty("value", value);
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(items()[0]?.label).toBe("Matric number");
      expect(api("form.update")).toHaveBeenCalledOnce();
      expect(api("form.create")).not.toHaveBeenCalled();
    }
  );

  it.each([
    ["Add question to Your details", "Question", "form.create"],
    ["Add section", "Section title", "form.create"],
    ["Edit About you", "Section title", "form.update"],
  ])("saves whatever was open (%s)", async (first, name, procedure) => {
    const { items } = await openForm(FORM);
    press(first);
    type(name, "Shoe size");

    press("Edit Can you drive?");

    await screen.findByRole("button", { name: "Edit Shoe size" });
    await waitForFocus(() => field("Question"));
    expect(field("Question")).toHaveProperty("value", "Can you drive?");
    expect(items().map(({ label }) => label)).toContain("Shoe size");
    expect(api(procedure)).toHaveBeenCalledOnce();
  });

  it.each([
    "Edit Student number",
    "Edit About you",
    "Add question to Your details",
    "Add section",
  ])("just switches when nothing has changed (%s)", async (first) => {
    await openForm(FORM);
    press(first);

    press("Edit Can you drive?");

    await waitForFocus(() => field("Question"));
    expect(field("Question")).toHaveProperty("value", "Can you drive?");
    button(first);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expectNothingSent();
  });

  it("stays at a blank question, and forgets the choice", async () => {
    await openChanged("  ");

    press("Edit Can you drive?");

    await screen.findByText("Enter a question or title");
    await waitForFocus(() => field("Question"));
    expect(field("Question").getAttribute("aria-invalid")).toBe("true");
    button("Edit Can you drive?");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expectNothingSent();

    type("Question", "Matric number");
    enter("Question");

    await waitForFocus(() => button("Edit Matric number"));
    expect(labels()).toContain("Can you drive?");
    expect(screen.queryByRole("textbox", { name: "Question" })).toBeNull();
  });

  it.each([
    ["Add question to Your details", "Question"],
    ["Add section", "Section title"],
  ])("stays at a new one with a problem (%s)", async (first, name) => {
    await openForm(FORM);
    press(first);
    type(name, "  ");

    press("Edit Can you drive?");

    await screen.findByText("Enter a question or title");
    await waitForFocus(() => field(name));
    button("Edit Can you drive?");
    expectNothingSent();
  });

  it("stays at a choice without options", async () => {
    await openForm([view(year({ options: ["First"] })), view(driver())]);
    press("Edit Year of study");
    type("Option 1", " ");

    press("Edit Can you drive?");

    await screen.findByText("Add at least one option");
    await waitForFocus(() => field("Option 1"));
    button("Edit Can you drive?");
    expectNothingSent();
  });

  it("stays when the save fails, and forgets the choice", async () => {
    await openChanged();
    api("form.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[form] Question not found")
    );

    press("Edit Can you drive?");

    await screen.findByText("Question not found");
    expect(field("Question")).toHaveProperty("value", "Matric number");
    button("Edit Can you drive?");

    enter("Question");

    await waitForFocus(() => button("Edit Matric number"));
    expect(labels()).toContain("Can you drive?");
    expect(screen.queryByRole("textbox", { name: "Question" })).toBeNull();
    expect(api("form.update")).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["Enter", () => enter("Question")],
    ["a click away", clickAway],
    ["choosing another", () => press("Edit Can you drive?")],
  ])(
    "opens the last one chosen while a save is on its way, after %s",
    async (_case, start) => {
      await openChanged();
      const letThrough = holdSave("form.update");
      start();
      await waitFor(() => {
        expect(api("form.update")).toHaveBeenCalledOnce();
      });

      press("Edit Can you drive?");
      press("Edit Year of study");
      expect(field("Question")).toHaveProperty("value", "Matric number");
      letThrough();

      await waitForLabels(["Matric number", "Can you drive?", "About you"]);
      await waitForFocus(() => field("Question"));
      expect(field("Question")).toHaveProperty("value", "Year of study");
      expect(api("form.update")).toHaveBeenCalledOnce();
    }
  );

  it("adds a new question only once, however often another is chosen", async () => {
    const { items } = await openForm(FORM);
    press("Add question to About you");
    within(block("About you")).getByRole("textbox", { name: "Question" });
    type("Question", "Shoe size");
    const letThrough = holdSave("form.create");

    press("Edit Can you drive?");
    await waitFor(() => {
      expect(api("form.create")).toHaveBeenCalledOnce();
    });
    press("Edit Can you drive?");
    press("Add section");
    letThrough();

    await waitForFocus(() => field("Section title"));
    await screen.findByRole("button", { name: "Edit Shoe size" });
    expect(api("form.create")).toHaveBeenCalledOnce();
    expect(items()).toHaveLength(FORM.length + 1);
  });
});
