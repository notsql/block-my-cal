import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, refusal, resetApi } from "../../../../../../api-fake";
import {
  driver,
  studentNumber,
} from "../../../../../../components/booking/form-fixture";
import {
  clickAway,
  EVENT_ID,
  expectNothingSent,
  field,
  holdSave,
  openForm,
  press,
  settle,
  type,
  view,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const UNSAVED = "Leave without saving?";
const FORM_PATH = `/events/${EVENT_ID}/form`;
const SETTINGS_PATH = `/events/${EVENT_ID}/settings`;

const openWith = async (opener: string, label: string) => {
  const { items, router } = await openForm([
    view(studentNumber()),
    view(driver()),
  ]);
  press(opener);
  type("Question", label);

  return {
    items,
    leave: () => {
      act(() => {
        router.history.push(SETTINGS_PATH);
      });
    },
    path: () => router.state.location.pathname,
  };
};

const openChanged = async (label = "Matric number") =>
  await openWith("Edit Student number", label);

const openNew = async (label: string) =>
  await openWith("Add question to Your details", label);

const waitForPath = async (path: () => string, expected: string) => {
  await waitFor(() => {
    expect(path()).toBe(expected);
  });
};

const keepEditing = async () => {
  await screen.findByRole("alertdialog", { name: UNSAVED });
  press("Keep editing");
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
};

const leaveAnyway = async () => {
  await screen.findByRole("alertdialog", { name: UNSAVED });
  press("Leave without saving");
};

describe("leaving the form while editing", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each([
    ["going back", () => undefined],
    ["clicking a link, itself a click away", clickAway],
  ])("saves first, then goes (%s)", async (_case, before) => {
    const { items, leave, path } = await openChanged();
    const letThrough = holdSave("form.update");

    before();
    leave();

    await waitFor(() => {
      expect(api("form.update")).toHaveBeenCalledOnce();
    });
    expect(path()).toBe(FORM_PATH);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    letThrough();

    await waitForPath(path, SETTINGS_PATH);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(items()[0]?.label).toBe("Matric number");
    expect(api("form.update")).toHaveBeenCalledOnce();
  });

  it("goes straight away when nothing has changed", async () => {
    const { leave, path } = await openChanged("Student number");

    leave();

    await waitForPath(path, SETTINGS_PATH);
    expectNothingSent();
  });

  it.each([
    ["going back", () => undefined],
    ["after a click away, which adds nothing itself", clickAway],
  ])("adds a new question first, then goes (%s)", async (_case, before) => {
    const { items, leave, path } = await openNew("Shoe size");
    before();
    await settle();
    expectNothingSent();

    leave();

    await waitForPath(path, SETTINGS_PATH);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(api("form.create")).toHaveBeenCalledOnce();
    expect(items().map(({ label }) => label)).toContain("Shoe size");
  });

  it("goes straight away from an untouched new question", async () => {
    const { leave, path } = await openNew("");

    leave();

    await waitForPath(path, SETTINGS_PATH);
    expectNothingSent();
  });

  it("asks when a new question has a problem", async () => {
    const { leave, path } = await openNew(" ");

    leave();
    await keepEditing();

    expect(path()).toBe(FORM_PATH);
    screen.getByText("Enter a question or title");
    expectNothingSent();
  });

  it("asks when there is a problem, which is shown on staying", async () => {
    const { items, leave, path } = await openChanged(" ");

    leave();
    await keepEditing();

    expect(path()).toBe(FORM_PATH);
    screen.getByText("Enter a question or title");
    expect(field("Question").getAttribute("aria-invalid")).toBe("true");
    expectNothingSent();

    type("Question", "Matric number");
    leave();
    await waitForPath(path, SETTINGS_PATH);
    expect(items()[0]?.label).toBe("Matric number");
  });

  it("asks when the save fails, and keeps what was typed", async () => {
    const { leave, path } = await openChanged();
    api("form.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[form] Question not found")
    );

    leave();
    await keepEditing();

    expect(path()).toBe(FORM_PATH);
    screen.getByText("Question not found");
    expect(field("Question")).toHaveProperty("value", "Matric number");
    expect(api("form.update")).toHaveBeenCalledOnce();
  });

  it("can be left without saving when there is a problem", async () => {
    const { leave, path } = await openChanged(" ");

    leave();
    await leaveAnyway();

    await waitForPath(path, SETTINGS_PATH);
    expectNothingSent();
  });

  it("can be left without saving when the save fails", async () => {
    const { items, leave, path } = await openChanged();
    api("form.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[form] Question not found")
    );

    leave();
    await leaveAnyway();

    await waitForPath(path, SETTINGS_PATH);
    expect(api("form.update")).toHaveBeenCalledOnce();
    expect(items()[0]?.label).toBe("Student number");
  });
});
