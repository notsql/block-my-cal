import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";

import {
  aboutYou,
  motivation,
  studentNumber,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  refusal,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  publicEventFixture,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { question } from "../../../../components/booking/question-queries";
import {
  atStep,
  currentStep,
  expectEmailRefused,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN,
  TEN_LABEL,
  toReview,
  type,
  WHEN,
  WHO,
} from "./booking-flow";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const ABOUT = "About you";
const FORM = [studentNumber(), aboutYou(), motivation()];
const ZONE = /Singapore Standard Time|Asia\/Singapore/u;
const PROMISES_CHANGES = /change it later|change your times/u;

// Everything given, the second question left blank, as far as the review.
const reviewAll = async (overrides: Partial<PublicEvent> = {}) => {
  await renderBooking(publicEventFixture({ form: FORM, ...overrides }));
  fillDetails();
  type(question("textbox", "Student number"), "A0123456X");
  await nextTo(ABOUT);
  await nextTo(WHO);
  fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));
  await nextTo(WHEN);
  await pickTen();
  await toReview();
};

describe("the review before booking", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("shows everything given, and sends nothing until Book", async () => {
    await reviewAll();

    expect(currentStep()).toBe("Review");
    expect(calls.submit).not.toHaveBeenCalled();
    for (const text of [
      "Grace Hopper",
      "grace@example.com",
      "Software",
      "Sat 09/01",
      "Student number",
      "A0123456X",
      "Why robotics?",
      "No answer",
    ]) {
      screen.getByText(text);
    }
    expect(screen.queryByText("Mechanical")).toBeNull();
    expect(document.body.textContent).toMatch(ZONE);

    press("Book");

    await waitFor(() => {
      expect(calls.submit).toHaveBeenCalledOnce();
    });
    expect(calls.submit.mock.calls[0]?.[0]).toMatchObject({
      answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
      email: "grace@example.com",
      name: "Grace Hopper",
      slotStarts: [TEN],
      teamIds: [SOFTWARE],
    });
  });

  it("goes back to a part to edit it, keeping the rest", async () => {
    await reviewAll();

    press("Edit times");
    await atStep(WHEN);
    expect(
      screen
        .getByRole("button", { name: TEN_LABEL })
        .getAttribute("aria-pressed")
    ).toBe("true");
    await toReview();

    press(`Edit ${ABOUT}`);
    await atStep(ABOUT);
    type(question("textbox", "Why robotics?"), "Robots");
    await nextTo(WHO);
    await nextTo(WHEN);
    await toReview();

    screen.getByText("Robots");
    screen.getByText("A0123456X");
  });

  it("says why a booking was refused, and can try again", async () => {
    await reviewAll();
    calls.submit.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", "Too many tries; wait a minute")
    );

    press("Book");

    await screen.findByText("Too many tries; wait a minute");
    press("Book");
    await atStep("Check your email");
  });

  it("takes a guest whose email is refused back to it", async () => {
    await reviewAll();
    calls.submit.mockRejectedValueOnce(
      refusal("CONFLICT", "This email has already booked")
    );

    press("Book");

    await atStep("Your details");
    await expectEmailRefused("This email has already booked");
  });
});

describe("the promise that a booking can be changed", () => {
  beforeEach(() => {
    resetCalls();
  });

  it.each([
    ["is not made when changes are off", false, false],
    ["is made by an older server's event", undefined, true],
  ])("%s", async (_case, allowChanges, promised) => {
    const isPromised = () =>
      PROMISES_CHANGES.test(document.body.textContent ?? "");
    await renderBooking(publicEventFixture({ allowChanges, teams: [] }));
    expect(isPromised()).toBe(promised);
    fillDetails();
    await nextTo(WHEN);
    await pickTen();
    await toReview();
    press("Book");

    await atStep("Check your email");
    expect(isPromised()).toBe(promised);
  });
});
