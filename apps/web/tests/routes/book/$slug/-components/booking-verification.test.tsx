import { act, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
  SLUG,
} from "../../../../components/booking/public-event-fixture";
import {
  queryQuestion,
  question,
} from "../../../../components/booking/question-queries";
import { pressEnter } from "../../../../press-enter";
import {
  atStep,
  backTo,
  book,
  codeField,
  currentStep,
  emailField,
  expectEmailRefused,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN,
  type,
  verifyCode,
  verifyEmail,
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
const GRACE = "grace@example.com";
const ADA = "ada@example.com";
const DRAFT_OFFER = "You have a saved draft";
const TOO_MANY = "Too many tries; wait a minute";
const VERIFY_FIRST = "Verify your email first";

const verifiedEvent = publicEventFixture({
  form: [studentNumber(), aboutYou(), motivation()],
  teams: [],
  verifyEmail: true,
});

const toCode = async (email = GRACE) => {
  type(emailField(), email);
  press("Continue");
  await codeField();
};

const nameField = () => screen.getByLabelText("Name");

// The step asks for the email and nothing else.
const expectEmailAlone = () => {
  screen.getByRole("heading", { name: DETAILS });
  emailField();
  expect(screen.queryByLabelText("Name")).toBeNull();
  expect(queryQuestion("textbox", "Student number")).toBeNull();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
};

describe("verifying a guest's email", () => {
  beforeEach(() => {
    resetCalls();
    calls.sendCode.mockResolvedValue(undefined);
    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-1" });
  });

  it("asks for the email alone, then its code, then everything else", async () => {
    await renderBooking(verifiedEvent);
    expectEmailAlone();
    expect(currentStep()).toBe("Details");

    await toCode();

    expect(calls.sendCode.mock.calls).toEqual([[{ slug: SLUG, email: GRACE }]]);
    expectEmailAlone();

    await verifyCode();

    await waitFor(() => {
      expect(document.activeElement).toBe(nameField());
    });
    expect(calls.verifyCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, code: "123456" }],
    ]);
    screen.getByRole("heading", { name: DETAILS });
    expect(emailField()).toHaveProperty("value", GRACE);
    type(nameField(), "Grace Hopper");
    type(question("textbox", "Student number"), "A0123456X");
    await nextTo("About you");
    await nextTo(WHEN);
    await pickTen();
    await book();
    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toEqual({
        slug: SLUG,
        name: "Grace Hopper",
        email: GRACE,
        teamIds: [],
        slotStarts: [TEN],
        answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
        proof: "proof-1",
      });
    });
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("sends no code to an invalid email", async () => {
    await renderBooking(verifiedEvent);
    type(emailField(), "grace@");

    press("Continue");

    await waitFor(() => {
      expect(emailField().getAttribute("aria-invalid")).toBe("true");
    });
    expect(calls.sendCode).not.toHaveBeenCalled();
    expectEmailAlone();
  });

  it("verifies on Enter in the code, sending no other code", async () => {
    await renderBooking(verifiedEvent);
    await toCode();
    const code = await codeField();
    type(code, "123456");

    pressEnter(code);

    await screen.findByLabelText("Name");
    expect(calls.verifyCode).toHaveBeenCalledOnce();
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("does not go on without a name", async () => {
    await renderBooking(verifiedEvent);
    await verifyEmail();

    press("Next");

    await screen.findByText("Enter your name");
    screen.getByRole("heading", { name: DETAILS });
  });

  it("says when a code is wrong, and takes another", async () => {
    calls.verifyCode.mockRejectedValueOnce(
      refusal("BAD_REQUEST", "That code is not right")
    );
    await renderBooking(verifiedEvent);
    await toCode();

    await verifyCode("000000");

    await screen.findByText("That code is not right");
    expectEmailAlone();

    await verifyCode();
    await screen.findByLabelText("Name");
  });

  it("sends a new code when asked", async () => {
    await renderBooking(verifiedEvent);
    await toCode();

    press("Send a new code");

    await screen.findByText("We sent a new code.");
    expect(calls.sendCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE }],
      [{ slug: SLUG, email: GRACE }],
    ]);
  });

  it("says beside the email when its address is not allowed", async () => {
    const message =
      "This event only takes bookings from certain email addresses";
    calls.sendCode.mockRejectedValueOnce(refusal("FORBIDDEN", message));
    await renderBooking(verifiedEvent);
    type(emailField(), GRACE);

    press("Continue");

    await expectEmailRefused(message);
    expectEmailAlone();

    await toCode(ADA);
  });

  it("says beside the email that its address has booked", async () => {
    const message = "This email has already booked; use the link we sent to it";
    calls.verifyCode.mockRejectedValueOnce(refusal("CONFLICT", message));
    await renderBooking(verifiedEvent);
    await toCode();

    await verifyCode();

    await expectEmailRefused(message);
    expectEmailAlone();

    await toCode(ADA);
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
  });

  it("alerts when the code cannot be sent", async () => {
    calls.sendCode.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", TOO_MANY)
    );
    await renderBooking(verifiedEvent);
    type(emailField(), GRACE);

    press("Continue");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(TOO_MANY);
    expect(emailField().getAttribute("aria-invalid")).not.toBe("true");

    press("Continue");
    await codeField();
  });

  it("ignores the answer to a code once its address has been edited", async () => {
    const checking = Promise.withResolvers<unknown>();
    calls.verifyCode.mockReturnValueOnce(checking.promise);
    await renderBooking(verifiedEvent);
    await toCode();
    await verifyCode();
    await waitFor(() => {
      expect(calls.verifyCode).toHaveBeenCalledOnce();
    });

    type(emailField(), ADA);
    await act(async () => {
      checking.resolve({
        draft: { answers: [], name: "Grace", slotStarts: [], teamIds: [] },
        proof: "proof-1",
      });
      await checking.promise;
    });

    expectEmailAlone();
    expect(screen.queryByRole("region", { name: DRAFT_OFFER })).toBeNull();
    expect(emailField()).toHaveProperty("value", ADA);

    await toCode(ADA);
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
  });

  it("hides the rest while the email is another, and keeps what was typed", async () => {
    await renderBooking(verifiedEvent);
    await verifyEmail();
    type(nameField(), "Grace Hopper");
    type(question("textbox", "Student number"), "A0123456X");
    await nextTo("About you");
    await backTo(DETAILS);

    type(emailField(), ADA);

    await waitFor(expectEmailAlone);

    type(emailField(), GRACE);

    expect(await screen.findByLabelText("Name")).toHaveProperty(
      "value",
      "Grace Hopper"
    );
    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "A0123456X"
    );
    await nextTo("About you");
    expect(calls.sendCode).toHaveBeenCalledOnce();

    await backTo(DETAILS);
    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-2" });
    await verifyEmail(ADA);
    await nextTo("About you");
    await nextTo(WHEN);
    await pickTen();
    await book();
    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toMatchObject({
        answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
        email: ADA,
        name: "Grace Hopper",
        proof: "proof-2",
      });
    });
  });

  it("verifies again when the booking is refused, keeping the rest", async () => {
    calls.submit.mockRejectedValueOnce(refusal("FORBIDDEN", VERIFY_FIRST));
    await renderBooking(verifiedEvent);
    await verifyEmail();
    type(nameField(), "Grace Hopper");
    type(question("textbox", "Student number"), "A0123456X");
    await nextTo("About you");
    type(question("textbox", "Why robotics?"), "Robots");
    await nextTo(WHEN);
    await pickTen();

    await book();

    await atStep(DETAILS);
    await expectEmailRefused(VERIFY_FIRST);
    expectEmailAlone();

    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-2" });
    press("Continue");
    await verifyCode();
    await screen.findByLabelText("Name");
    expect(calls.sendCode).toHaveBeenCalledTimes(2);
    await nextTo("About you");
    await nextTo(WHEN);
    await book();

    await waitFor(() => {
      expect(calls.submit.mock.calls[1]?.[0]).toEqual({
        slug: SLUG,
        name: "Grace Hopper",
        email: GRACE,
        teamIds: [],
        slotStarts: [TEN],
        answers: [
          { itemId: studentNumber().id, value: "A0123456X" },
          { itemId: motivation().id, value: "Robots" },
        ],
        proof: "proof-2",
      });
    });
  });
});
