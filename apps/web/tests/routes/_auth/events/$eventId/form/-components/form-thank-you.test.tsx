import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, refusal, resetApi } from "../../../../../../api-fake";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import { getMessage } from "../../../../../../components/booking/message-queries";
import { guestText } from "../../../../../../components/booking/message-shape";
import { follows } from "../../../../../../components/booking/question-queries";
import { EVENT, SETTINGS } from "./facts";
import {
  block,
  button,
  clickAway,
  EVENT_ID,
  expectNothingSent,
  field,
  openForm,
  press,
  sentSettings,
  TIMES,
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

const ADD = "Add thank-you message";
const EDIT = "Edit thank-you message";
const MESSAGE = "Thank-you message";
const HINT = "Guests see this once they have booked.";
const PLACEHOLDER = "Thank guests and tell them what happens next.";
const THANKS = "Thanks for booking!\nSee you soon.";
const TOO_LONG = "Keep the message under 5001 characters";

const openWith = async (thankYouMessage: string) =>
  await openForm([view(studentNumber())], { ...EVENT, thankYouMessage });

const sentMessage = () => sentSettings().at(-1)?.thankYouMessage;

describe("the message guests see once they have booked", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each([
    ["there is none", "", ADD],
    ["there is one", THANKS, EDIT],
  ])(
    "is headed and explained once, also while edited, when %s",
    async (_case, thankYouMessage, opener) => {
      const expectHeaded = () => {
        screen.getByRole("heading", { level: 3, name: MESSAGE });
        // Finding one by text also means there is no second copy.
        screen.getByText(HINT);
      };
      await openWith(thankYouMessage);
      expectHeaded();

      press(opener);
      await waitForFocus(() => field(MESSAGE));
      expectHeaded();

      press("Cancel");
      await waitForFocus(() => button(opener));
    }
  );

  it("shows what to write on the button that adds one", async () => {
    await openWith("");

    screen.getByRole("button", { description: PLACEHOLDER, name: ADD });
    screen.getByText(PLACEHOLDER);
    expect(screen.queryByRole("region", { name: MESSAGE })).toBeNull();
  });

  it("can be added after the times, leaving the event's other settings alone", async () => {
    await openWith("");
    expect(follows(block(TIMES), button(ADD))).toBe(true);

    press(ADD);
    await waitForFocus(() => field(MESSAGE));
    type(MESSAGE, THANKS);
    clickAway();

    await screen.findByRole("button", { name: EDIT });
    await waitFor(() => {
      getMessage(THANKS, block(MESSAGE));
    });
    expect(screen.queryByRole("button", { name: ADD })).toBeNull();
    expect(sentSettings()).toEqual([
      {
        ...SETTINGS,
        eventId: EVENT_ID,
        thankYouMessage: expect.any(String),
      },
    ]);
    expect(guestText(sentMessage())).toBe(THANKS);
    // The opening message is another one, saved its own way.
    expect(api("form.setMessage")).not.toHaveBeenCalled();
  });

  it("starts from the one there is, and goes when cleared", async () => {
    await openWith(THANKS);
    press(EDIT);
    expect(textIn(MESSAGE)).toBe(THANKS);

    type(MESSAGE, "");
    clickAway();

    await screen.findByRole("button", { name: ADD });
    expect(sentMessage()).toBe("");
    expect(screen.queryByRole("region", { name: MESSAGE })).toBeNull();
  });

  it("sends nothing when it is cancelled", async () => {
    await openWith(THANKS);
    press(EDIT);
    type(MESSAGE, "Bye");

    press("Cancel");

    await waitForClosedEditor();
    getMessage(THANKS, block(MESSAGE));
    expectNothingSent();
  });

  it("stays open when too long, sending nothing", async () => {
    await openWith("");
    press(ADD);
    type(MESSAGE, "a".repeat(5001));

    clickAway();

    await screen.findByText(TOO_LONG);
    expectNothingSent();
  });

  it("keeps the text when a save fails, saying why", async () => {
    await openWith("");
    press(ADD);
    type(MESSAGE, THANKS);
    api("event.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[event] Event not found")
    );

    clickAway();

    await screen.findByText("Event not found");
    expect(textIn(MESSAGE)).toBe(THANKS);
  });
});
