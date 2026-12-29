import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { click } from "../../../../../../click";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import {
  EDITOR,
  getBusy,
  holdEditorCode,
  queryBusy,
} from "../../../../../../components/form/held-editor";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

const EDIT = "Edit event description";
const NAME = "Event description";
const MESSAGE = "**Bring** your card";
const CHANGED = "Bring your *passport*";
const HINT = "Guests see this before they start.";
const TOO_LONG = "Keep the message under 5001 characters";

// The form page as someone finds it who has loaded no editor code.
const openPage = async () => {
  const page = await import("./form-page");
  page.serveForm([page.view(studentNumber())]);
  const { message } = await page.openFormPage({ formMessage: MESSAGE });
  await screen.findByRole("button", { name: EDIT });

  return { ...page, message };
};

describe("the form page before the rich text editor has arrived", () => {
  beforeEach(() => {
    // The page and the fake API it talks to start afresh together.
    vi.resetModules();
    vi.doMock(
      "@/utils/orpc",
      async () => (await import("../../../../../../api-fake")).apiFake
    );
  });

  afterEach(() => {
    vi.doUnmock(EDITOR);
    vi.doUnmock("@/utils/orpc");
  });

  it("fetches it without being asked, or holding up the page", async () => {
    const code = holdEditorCode();

    await openPage();

    await waitFor(() => {
      expect(code.requests()).toBe(1);
    });
    expect(queryBusy()).toBeNull();
  });

  it("keeps an opened message open and unsaved until it can be edited", async () => {
    const code = holdEditorCode();
    const { clickAway, editor, expectNothingSent, field, message, ...page } =
      await openPage();

    page.press(EDIT);
    await waitFor(() => {
      expect(getBusy().textContent).toContain("Bring your card");
    });
    click(getBusy());
    await page.settle();
    getBusy();
    expectNothingSent();

    await code.arrive();

    await page.waitForFocus(() => field(NAME));
    await page.settle();
    expect(page.hasCaretAtEnd(NAME)).toBe(true);
    expect(editor().contains(field(NAME))).toBe(true);
    expectNothingSent();

    page.type(NAME, "Bring your passport");
    clickAway();

    await page.waitForClosedEditor();
    expect(message()).toBe("Bring your passport");
  });

  it("gives a plain box for the Markdown when it can't be fetched, which still saves", async () => {
    const code = holdEditorCode();
    const { clickAway, field, message, ...page } = await openPage();

    page.press(EDIT);
    await code.fail();

    await waitFor(() => {
      expect(field(NAME)).toBeInstanceOf(HTMLTextAreaElement);
    });
    expect(field(NAME)).toHaveProperty("value", MESSAGE);
    expect(queryBusy()).toBeNull();
    screen.getByText(HINT);

    page.type(NAME, "a".repeat(5001));
    clickAway();
    await screen.findByText(TOO_LONG);
    expect(field(NAME).getAttribute("aria-invalid")).toBe("true");
    page.expectNothingSent();

    page.type(NAME, CHANGED);
    clickAway();

    await page.waitForClosedEditor();
    expect(message()).toBe(CHANGED);
  });
});
