import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
import {
  aboutYou,
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import { pickSelectOption } from "../../../../../../pick-select-option";
import {
  block,
  button,
  clickAway,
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
const FAILURE = "Event not found";
const FORM = [view(studentNumber()), view(driver()), view(aboutYou())];

// Each kind of new item: what opens it, its first field, and what adds it.
const NEW = [
  {
    add: "Add question",
    name: "Question",
    opener: "Add question to Your details",
  },
  { add: "Add section", name: "Section title", opener: "Add section" },
];

const TYPED = [
  ["nothing typed", ""],
  ["a title typed", "Shoe size"],
  ["only spaces typed", "  "],
] as const;

const AWAY: [string, () => void][] = [
  ["the page heading", clickAway],
  ["the blank page", () => click(document.body)],
  ["a row that is always asked", () => click(screen.getByText("Email"))],
  ["the times guests pick", () => click(block(TIMES))],
];

const openNew = async (opener: string, name: string, label: string) => {
  const form = await openForm(FORM);
  press(opener);
  await waitForFocus(() => field(name));
  if (label !== "") {
    type(name, label);
  }

  return { ...form, input: field(name) };
};

// The same editor as before, with nothing sent and nothing complained about.
const expectLeftAlone = async (input: HTMLElement, label: string) => {
  await settle();
  await settle();

  expect(input.isConnected).toBe(true);
  expect(input).toHaveProperty("value", label);
  expect(screen.queryByText(NO_LABEL)).toBeNull();
  expectNothingSent();
};

describe.each(NEW)("a new item ($opener)", ({ add, name, opener }) => {
  beforeEach(() => {
    resetApi();
  });

  describe.each(TYPED)("with %s", (_typed, label) => {
    it.each(AWAY)("stays open on a click on %s", async (_case, leave) => {
      const { input } = await openNew(opener, name, label);

      leave();

      await expectLeftAlone(input, label);
    });

    it("stays open when a row's menu is opened", async () => {
      const { input } = await openNew(opener, name, label);

      const menu = await openActions("Question actions, Can you drive?");

      await expectLeftAlone(input, label);
      expect(menu.isConnected).toBe(true);
    });

    it.each([
      ["Tab", "Section actions, About you", false],
      ["Shift+Tab", "Edit Can you drive?", true],
    ])("stays open when %s leaves it", async (_key, to, shiftKey) => {
      const { input } = await openNew(opener, name, label);

      tabTo(button(to), shiftKey);

      await expectLeftAlone(input, label);
      expect(document.activeElement).toBe(button(to));
    });
  });

  it("can still be added after a click away", async () => {
    await openNew(opener, name, "Shoe size");
    clickAway();
    await settle();

    press(add);

    await waitForFocus(() => button("Edit Shoe size"));
    expect(api("form.create")).toHaveBeenCalledOnce();
  });

  it("can still be cancelled after a click away", async () => {
    await openNew(opener, name, "Shoe size");
    clickAway();
    await settle();

    press("Cancel");

    await waitForFocus(() => button(opener));
    await waitForClosedEditor();
    await waitForLabels(["Student number", "Can you drive?", "About you"]);
    expectNothingSent();
  });

  it("is saved by its button, back to its Edit button", async () => {
    const { items } = await openNew(opener, name, "Shoe size");

    press(add);

    await waitForFocus(() => button("Edit Shoe size"));
    await waitForClosedEditor();
    button(opener);
    expect(api("form.create")).toHaveBeenCalledOnce();
    expect(items().filter((item) => item.label === "Shoe size")).toHaveLength(
      1
    );
  });

  it.each([
    ["nothing typed", ""],
    ["only spaces typed", "  "],
  ])("is not saved by its button with %s", async (_case, label) => {
    await openNew(opener, name, label);

    press(add);

    await screen.findByText(NO_LABEL);
    await waitForFocus(() => field(name));
    expect(field(name).getAttribute("aria-invalid")).toBe("true");
    expectNothingSent();
  });

  it("says when it is saving, but not that a click away saves", async () => {
    await openNew(opener, name, "Shoe size");
    expect(screen.queryByText(HINT)).toBeNull();
    expect(screen.queryByText("Saving…")).toBeNull();
    expect(isDisabled(button(add))).toBe(false);
    const letThrough = holdSave("form.create");

    press(add);

    await screen.findByText("Saving…");
    expect(screen.queryByText(HINT)).toBeNull();
    expect(isDisabled(button(add))).toBe(true);
    letThrough();
    await waitForClosedEditor();
  });

  it("sends one request however often it is added", async () => {
    await openNew(opener, name, "Shoe size");
    const letThrough = holdSave("form.create");

    press(add);
    press(add);
    await waitFor(() => {
      expect(api("form.create")).toHaveBeenCalledOnce();
    });
    press(add);
    enter(name);
    clickAway();
    await settle();
    letThrough();

    await waitForClosedEditor();
    await screen.findByRole("button", { name: "Edit Shoe size" });
    expect(api("form.create")).toHaveBeenCalledOnce();
  });

  it("stays when the save fails, and can be tried again", async () => {
    await openNew(opener, name, "Shoe size");
    api("form.create").mockRejectedValueOnce(
      refusal("NOT_FOUND", `[form] ${FAILURE}`)
    );

    press(add);
    await screen.findByText(FAILURE);
    expect(field(name)).toHaveProperty("value", "Shoe size");
    clickAway();
    await settle();
    screen.getByText(FAILURE);
    expect(api("form.create")).toHaveBeenCalledOnce();

    press(add);

    await waitForFocus(() => button("Edit Shoe size"));
    expect(api("form.create")).toHaveBeenCalledTimes(2);
  });
});

describe("a new choice", () => {
  beforeEach(() => {
    resetApi();
  });

  it("is not saved by its button without options", async () => {
    await openNew("Add question to Your details", "Question", "Shirt size");
    await pickSelectOption("Type", "Choose one");

    press("Add question");

    await screen.findByText("Add at least one option");
    expectNothingSent();
  });
});
