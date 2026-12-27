import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  aboutYou,
  motivation,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  getMessage,
  queryMessage,
} from "../../../../components/booking/message-queries";
import { publicEventFixture } from "../../../../components/booking/public-event-fixture";
import { follows } from "../../../../components/booking/question-queries";
import {
  atStep,
  backTo,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  WHEN,
} from "./booking-flow";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const DETAILS = "Your details";
const CHECK_EMAIL = "Check your email";
const MESSAGE = "Welcome!\nRead https://example.com/faq first.";
const MARKDOWN = "**Welcome!**\nRead [our FAQ](https://example.com/faq) first.";

const withMessage = (
  overrides: Parameters<typeof publicEventFixture>[0] = {}
) => publicEventFixture({ formMessage: MESSAGE, teams: [], ...overrides });

describe("the organiser's message on the booking page", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("comes between the event's name and the form", async () => {
    await renderBooking(withMessage());

    const message = getMessage(MESSAGE);
    expect(follows(screen.getByRole("heading", { level: 1 }), message)).toBe(
      true
    );
    expect(follows(message, screen.getByRole("list", { name: "Steps" }))).toBe(
      true
    );
    expect(
      follows(message, screen.getByRole("heading", { name: DETAILS }))
    ).toBe(true);
    screen.getByRole("link", { name: "https://example.com/faq" });
  });

  it("is formatted", async () => {
    await renderBooking(withMessage({ formMessage: MARKDOWN }));

    const message = getMessage("Welcome!\nRead our FAQ first.");
    expect(within(message).getByRole("strong").textContent).toBe("Welcome!");
    expect(
      within(message)
        .getByRole("link", { name: "our FAQ" })
        .getAttribute("href")
    ).toBe("https://example.com/faq");
  });

  it("is only on the first step, and there again on going back", async () => {
    await renderBooking(withMessage({ form: [aboutYou(), motivation()] }));
    getMessage(MESSAGE);
    fillDetails();

    await nextTo("About you");
    expect(queryMessage(MESSAGE)).toBeNull();
    await nextTo(WHEN);
    expect(queryMessage(MESSAGE)).toBeNull();

    await backTo("About you");
    expect(queryMessage(MESSAGE)).toBeNull();
    await backTo(DETAILS);
    getMessage(MESSAGE);
  });

  it("is gone once booked", async () => {
    await renderBooking(withMessage());
    getMessage(MESSAGE);
    fillDetails();
    await nextTo(WHEN);
    await pickTen();

    press("Book");

    await atStep(CHECK_EMAIL);
    expect(calls.submit).toHaveBeenCalledOnce();
    expect(queryMessage(MESSAGE)).toBeNull();
  });

  it("makes way for the email code", async () => {
    await renderBooking(withMessage({ verifyEmail: true }));
    getMessage(MESSAGE);
    fillDetails();

    await nextTo(CHECK_EMAIL);
    expect(queryMessage(MESSAGE)).toBeNull();

    press("Use a different email");
    await atStep(DETAILS);
    getMessage(MESSAGE);
  });

  it.each([
    ["is by invitation", { access: "invite_only" }],
    ["is not taking bookings", { status: "closed" }],
  ] as const)("is not shown when the event %s", async (reason, change) => {
    const { changeEvent } = await renderBooking(withMessage());
    getMessage(MESSAGE);

    await changeEvent(withMessage(change));

    await screen.findByText(`This event ${reason}`);
    expect(queryMessage(MESSAGE)).toBeNull();
  });

  it.each([
    ["is empty", ""],
    ["is not sent by an older API", undefined],
  ])("leaves the form alone when it %s", async (_case, formMessage) => {
    const { changeEvent } = await renderBooking(withMessage());
    getMessage(MESSAGE);

    await changeEvent(withMessage({ formMessage }));

    await waitFor(() => {
      expect(queryMessage(MESSAGE)).toBeNull();
    });
    screen.getByRole("heading", { name: DETAILS });
  });
});
