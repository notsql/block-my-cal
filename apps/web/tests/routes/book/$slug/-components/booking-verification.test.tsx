import { act, fireEvent, screen, waitFor } from "@testing-library/react";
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
import { TEN_TO_HALF_PAST } from "../../../../components/booking/time-ranges";
import { isDisabled } from "../../../../is-disabled";
import { pressEnter } from "../../../../press-enter";
import {
  atStep,
  backTo,
  book,
  changeEmail,
  codeField,
  currentStep,
  emailField,
  expectCodeAwaited,
  expectEmailRefused,
  expectVerified,
  nextTo,
  pickTen,
  press,
  queryPrivacyNote,
  renderBooking,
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
  press("Get code");
  await codeField();
};

const nameField = () => screen.getByLabelText("Name");

// The step asks for the email and nothing else.
const expectEmailAlone = () => {
  screen.getByRole("heading", { name: DETAILS });
  emailField();
  expect(queryPrivacyNote()).not.toBeNull();
  expect(screen.queryByLabelText("Name")).toBeNull();
  expect(queryQuestion("textbox", "Student number")).toBeNull();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
};

const queryGetCode = () => screen.queryByRole("button", { name: "Get code" });

// No code is awaited for the address in the field, so one can be asked for.
const expectCodeOffered = () => {
  expectEmailAlone();
  screen.getByRole("button", { name: "Get code" });
  expect(isDisabled(emailField())).toBe(false);
  expect(screen.queryByRole("textbox", { name: "Code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Change email" })).toBeNull();
  expect(screen.queryByText("Verified")).toBeNull();
};

describe("verifying a guest's email", () => {
  beforeEach(() => {
    resetCalls();
    calls.sendCode.mockResolvedValue(undefined);
    calls.verifyCode.mockResolvedValue({
      draft: null,
      hasBooking: false,
      proof: "proof-1",
    });
  });

  it("asks for the email alone, then its code, then everything else", async () => {
    await renderBooking(verifiedEvent);
    expectCodeOffered();
    expect(currentStep()).toBe("Details");

    await toCode();

    expect(calls.sendCode.mock.calls).toEqual([[{ slug: SLUG, email: GRACE }]]);
    await expectCodeAwaited();
    expect(document.activeElement).toBe(await codeField());
    expect(currentStep()).toBe("Details");
    expect(
      screen.getByRole("heading", { name: "Check your email" }).textContent
    ).toContain("1");

    await verifyCode();

    await waitFor(() => {
      expect(document.activeElement).toBe(nameField());
    });
    expect(calls.verifyCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, code: "123456" }],
    ]);
    await expectVerified();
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
        times: [TEN_TO_HALF_PAST],
        answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
        proof: "proof-1",
      });
    });
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("sends no code to an invalid email", async () => {
    await renderBooking(verifiedEvent);
    type(emailField(), "grace@");

    press("Get code");

    await waitFor(() => {
      expect(emailField().getAttribute("aria-invalid")).toBe("true");
    });
    expect(calls.sendCode).not.toHaveBeenCalled();
    expectCodeOffered();
  });

  it("sends the code on Enter in the email, and only one while it is sending", async () => {
    const sending = Promise.withResolvers<undefined>();
    calls.sendCode.mockReturnValueOnce(sending.promise);
    await renderBooking(verifiedEvent);
    expectCodeOffered();
    type(emailField(), GRACE);

    pressEnter(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Email" })
    );

    expect(
      await screen.findByRole("button", { name: "Sending code…" })
    ).toHaveProperty("disabled", true);
    expect(queryGetCode()).toBeNull();
    expect(isDisabled(emailField())).toBe(true);

    sending.resolve(undefined);
    await codeField();
    expect(calls.sendCode.mock.calls).toEqual([[{ slug: SLUG, email: GRACE }]]);
    expect(screen.queryByRole("button", { name: "Sending code…" })).toBeNull();
    expect(queryGetCode()).toBeNull();
  });

  it("checks a code once, at its sixth digit, whatever Enter does", async () => {
    const checking = Promise.withResolvers<unknown>();
    calls.verifyCode.mockReturnValueOnce(checking.promise);
    await renderBooking(verifiedEvent);
    await toCode();
    const code = await codeField();

    type(code, "12345");
    pressEnter(code);
    type(code, "123456");
    pressEnter(code);

    await waitFor(async () => {
      expect(isDisabled(await codeField())).toBe(true);
    });
    pressEnter(await codeField());
    await act(async () => {
      checking.resolve({ draft: null, proof: "proof-1" });
      await checking.promise;
    });
    await screen.findByLabelText("Name");
    expect(calls.verifyCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, code: "123456" }],
    ]);
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("checks a pasted code, without its spaces", async () => {
    await renderBooking(verifiedEvent);
    await toCode();

    fireEvent.paste(await codeField(), {
      clipboardData: { getData: () => "123 456" },
    });

    await screen.findByLabelText("Name");
    expect(calls.verifyCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, code: "123456" }],
    ]);
  });

  it("does not go on without a name", async () => {
    await renderBooking(verifiedEvent);
    await verifyEmail();

    press("Next");

    await screen.findByText("Enter your name");
    screen.getByRole("heading", { name: DETAILS });
  });

  it("says when a code is wrong, and takes another", async () => {
    const checking = Promise.withResolvers<unknown>();
    calls.verifyCode.mockReturnValueOnce(checking.promise);
    await renderBooking(verifiedEvent);
    await toCode();

    await verifyCode("000000");
    await waitFor(async () => {
      expect(isDisabled(await codeField())).toBe(true);
    });
    // A browser takes the keyboard from a field once it is disabled; jsdom leaves it there.
    act(() => {
      screen.getByRole("textbox", { name: "Code" }).blur();
    });
    checking.reject(refusal("BAD_REQUEST", "That code is not right"));

    await screen.findByText("That code is not right");
    await waitFor(async () => {
      expect(document.activeElement).toBe(await codeField());
    });
    expect(await codeField()).toHaveProperty("value", "");
    await expectCodeAwaited();

    await verifyCode();
    await screen.findByLabelText("Name");
  });

  it("sends a new code when asked", async () => {
    await renderBooking(verifiedEvent);
    await toCode();
    type(await codeField(), "123");

    press("Send a new code");

    await screen.findByText("We sent a new code.");
    await waitFor(async () => {
      expect(document.activeElement).toBe(await codeField());
    });
    expect(await codeField()).toHaveProperty("value", "");
    expect(calls.verifyCode).not.toHaveBeenCalled();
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

    press("Get code");

    await expectEmailRefused(message);
    expectCodeOffered();

    await toCode(ADA);
    await expectCodeAwaited(ADA);
  });

  it("says beside the email that its address has booked, when an older server refuses it", async () => {
    const message = "This email has already booked; use the link we sent to it";
    calls.verifyCode.mockRejectedValueOnce(refusal("CONFLICT", message));
    await renderBooking(verifiedEvent);
    await toCode();

    await verifyCode();

    await expectEmailRefused(message);
    expectCodeOffered();

    await toCode(ADA);
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
  });

  it("alerts when the code cannot be sent", async () => {
    calls.sendCode.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", TOO_MANY)
    );
    await renderBooking(verifiedEvent);
    type(emailField(), GRACE);

    press("Get code");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(TOO_MANY);
    expect(emailField().getAttribute("aria-invalid")).not.toBe("true");
    expectCodeOffered();

    press("Get code");
    await codeField();
  });

  it("ignores the answer to a code once another email is asked for", async () => {
    const checking = Promise.withResolvers<unknown>();
    calls.verifyCode.mockReturnValueOnce(checking.promise);
    await renderBooking(verifiedEvent);
    await toCode();
    await verifyCode();
    await waitFor(() => {
      expect(calls.verifyCode).toHaveBeenCalledOnce();
    });

    await changeEmail();
    await act(async () => {
      checking.resolve({
        draft: {
          answers: [],
          name: "Grace",
          slotStarts: [],
          teamIds: [],
          times: [],
        },
        proof: "proof-1",
      });
      await checking.promise;
    });

    expectCodeOffered();
    expect(screen.queryByRole("region", { name: DRAFT_OFFER })).toBeNull();
    expect(emailField()).toHaveProperty("value", GRACE);

    await toCode(ADA);
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
  });

  it("opens a booking only for the code still wanted", async () => {
    const checking = Promise.withResolvers<unknown>();
    calls.verifyCode.mockReturnValueOnce(checking.promise);
    const { router, waitForOwnPage } = await renderBooking(verifiedEvent);
    await toCode();
    await verifyCode();
    await waitFor(() => {
      expect(calls.verifyCode).toHaveBeenCalledOnce();
    });

    await changeEmail();
    await act(async () => {
      checking.resolve({ draft: null, hasBooking: true, proof: "proof-1" });
      await checking.promise;
    });

    expectCodeOffered();
    expect(router.state.location.pathname).toBe("/");

    calls.verifyCode.mockResolvedValue({
      draft: null,
      hasBooking: true,
      proof: "proof-2",
    });
    await toCode();
    await verifyCode();
    await waitForOwnPage("proof-2");
  });

  it("sends another code to an address whose code was awaited", async () => {
    await renderBooking(verifiedEvent);
    await toCode();

    await changeEmail();

    expectCodeOffered();
    expect(emailField()).toHaveProperty("value", GRACE);
    await toCode();
    expect(calls.sendCode).toHaveBeenCalledTimes(2);
    await verifyCode();
    await screen.findByLabelText("Name");
  });

  it("hides the rest while the email is another, and keeps what was typed", async () => {
    await renderBooking(verifiedEvent);
    await verifyEmail();
    type(nameField(), "Grace Hopper");
    type(question("textbox", "Student number"), "A0123456X");
    await nextTo("About you");
    await backTo(DETAILS);
    await expectVerified();

    await changeEmail();

    expectCodeOffered();
    expect(emailField()).toHaveProperty("value", GRACE);
    type(emailField(), ADA);
    type(emailField(), GRACE);
    expectCodeOffered();

    press("Get code");

    expect(await screen.findByLabelText("Name")).toHaveProperty(
      "value",
      "Grace Hopper"
    );
    await expectVerified();
    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "A0123456X"
    );
    await nextTo("About you");
    expect(calls.sendCode).toHaveBeenCalledOnce();

    await backTo(DETAILS);
    await changeEmail();
    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-2" });
    await verifyEmail(ADA);
    await expectVerified(ADA);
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
    expectCodeOffered();

    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-2" });
    press("Get code");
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
        times: [TEN_TO_HALF_PAST],
        answers: [
          { itemId: studentNumber().id, value: "A0123456X" },
          { itemId: motivation().id, value: "Robots" },
        ],
        proof: "proof-2",
      });
    });
  });
});
