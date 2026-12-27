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
  follows,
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
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN,
  type,
  verifyCode,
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
const ALREADY_BOOKED =
  "This email has already booked; use the link we sent to it";
const VERIFY_FIRST = "Verify your email first";

const verifiedEvent = publicEventFixture({ teams: [], verifyEmail: true });
const withForm = publicEventFixture({
  form: [studentNumber(), aboutYou(), motivation()],
  teams: [],
  verifyEmail: true,
});

const toCode = async (email = GRACE) => {
  fillDetails(email);
  press("Next");
  await codeField();
};

const queryCode = () => screen.queryByRole("textbox", { name: "Code" });

const verify = async (heading: string) => {
  await toCode();
  await verifyCode();
  await atStep(heading);
};

describe("verifying a guest's email", () => {
  beforeEach(() => {
    resetCalls();
    calls.sendCode.mockResolvedValue(undefined);
    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-1" });
  });

  it("asks for the emailed code on the details, which stay filled in", async () => {
    await renderBooking(withForm);
    type(question("textbox", "Student number"), "A0123456X");

    await toCode();

    expect(calls.sendCode.mock.calls).toEqual([[{ slug: SLUG, email: GRACE }]]);
    const code = await codeField();
    await waitFor(() => {
      expect(document.activeElement).toBe(code);
    });
    screen.getByRole("heading", { name: DETAILS });
    expect(screen.getByLabelText("Name")).toHaveProperty(
      "value",
      "Grace Hopper"
    );
    expect(emailField()).toHaveProperty("value", GRACE);
    const number = question("textbox", "Student number");
    expect(number).toHaveProperty("value", "A0123456X");
    expect(follows(emailField(), code)).toBe(true);
    expect(follows(code, number)).toBe(true);
    expect(currentStep()).toBe("Details");
    // Browsers drop a form inside a form.
    expect(document.querySelector("form form")).toBeNull();
  });

  it("verifies on Enter in the code, sending no other code", async () => {
    await renderBooking(verifiedEvent);
    await toCode();
    const code = await codeField();
    screen.getByRole("heading", { name: DETAILS });
    type(code, "123456");

    pressEnter(code);

    await atStep(WHEN);
    expect(calls.verifyCode).toHaveBeenCalledOnce();
    expect(calls.sendCode).toHaveBeenCalledOnce();
  });

  it("asks again for an address edited after its code was sent", async () => {
    await renderBooking(verifiedEvent);
    await toCode();

    type(emailField(), ADA);

    await waitFor(() => {
      expect(queryCode()).toBeNull();
    });
    press("Next");
    await codeField();
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
    await verifyCode();
    await atStep(WHEN);
    expect(calls.verifyCode.mock.calls).toEqual([
      [{ slug: SLUG, email: ADA, code: "123456" }],
    ]);
  });

  it("checks what was edited beside the code before moving on", async () => {
    await renderBooking(
      publicEventFixture({
        form: [studentNumber({ required: true })],
        teams: [],
        verifyEmail: true,
      })
    );
    type(question("textbox", "Student number"), "A0123456X");
    await toCode();
    type(screen.getByLabelText("Name"), "");
    type(question("textbox", "Student number"), "");

    await verifyCode();

    await screen.findByText("Enter your name");
    await screen.findByText("Answer this question");
    screen.getByRole("heading", { name: DETAILS });
  });

  it("shows that the code is on its way", async () => {
    const sending = Promise.withResolvers<void>();
    calls.sendCode.mockReturnValue(sending.promise);
    await renderBooking(verifiedEvent);
    fillDetails();
    const button = screen.getByRole("button", { name: "Next" });

    press("Next");

    await waitFor(() => {
      expect(calls.sendCode).toHaveBeenCalledOnce();
      expect(
        button.hasAttribute("disabled") ||
          button.getAttribute("aria-disabled") === "true" ||
          button.getAttribute("aria-busy") === "true"
      ).toBe(true);
    });
    screen.getByRole("heading", { name: DETAILS });

    act(() => {
      sending.resolve();
    });
    await codeField();
  });

  it("sends no code while the details have problems", async () => {
    await renderBooking(
      publicEventFixture({
        form: [studentNumber({ required: true })],
        teams: [],
        verifyEmail: true,
      })
    );
    fillDetails();

    press("Next");

    await screen.findByText("Answer this question");
    expect(calls.sendCode).not.toHaveBeenCalled();
  });

  it("moves on with a right code and books with its proof", async () => {
    await renderBooking(verifiedEvent);

    await verify(WHEN);

    expect(calls.verifyCode.mock.calls).toEqual([
      [{ slug: SLUG, email: GRACE, code: "123456" }],
    ]);
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: WHEN })
      );
    });
    await pickTen();
    await book();
    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toEqual({
        slug: SLUG,
        name: "Grace Hopper",
        email: GRACE,
        teamIds: [],
        slotStarts: [TEN],
        answers: [],
        proof: "proof-1",
      });
    });
  });

  it("goes on to the first section", async () => {
    await renderBooking(withForm);

    await verify("About you");

    expect(currentStep()).toBe("About you");
  });

  it("says when a code is wrong, and takes another", async () => {
    calls.verifyCode.mockRejectedValueOnce(
      refusal("BAD_REQUEST", "That code is not right")
    );
    await renderBooking(verifiedEvent);
    await toCode();

    await verifyCode("000000");

    await screen.findByText("That code is not right");
    screen.getByRole("heading", { name: DETAILS });

    await verifyCode();
    await atStep(WHEN);
  });

  it("says beside the email that its address has booked", async () => {
    calls.verifyCode.mockRejectedValueOnce(refusal("CONFLICT", ALREADY_BOOKED));
    await renderBooking(verifiedEvent);
    await toCode();

    await verifyCode();

    await atStep(DETAILS);
    await expectEmailRefused(ALREADY_BOOKED);
    expect(emailField()).toHaveProperty("value", GRACE);

    type(emailField(), ADA);
    press("Next");
    await codeField();
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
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

  it("says when a new code cannot be sent", async () => {
    await renderBooking(verifiedEvent);
    await toCode();
    calls.sendCode.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", "Too many tries; wait a minute")
    );

    press("Send a new code");

    await screen.findByText("Too many tries; wait a minute");
    await codeField();
    expect(screen.queryByText("We sent a new code.")).toBeNull();
  });

  it("asks once per address", async () => {
    await renderBooking(verifiedEvent);
    await verify(WHEN);

    await backTo(DETAILS);
    await nextTo(WHEN);
    expect(calls.sendCode).toHaveBeenCalledOnce();

    await backTo(DETAILS);
    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-2" });
    type(emailField(), ADA);
    press("Next");
    await codeField();
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
    await verifyCode();
    await atStep(WHEN);
    await pickTen();
    await book();

    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toMatchObject({
        email: ADA,
        proof: "proof-2",
      });
    });
  });

  it("says beside the email when its address is not allowed", async () => {
    const message =
      "This event only takes bookings from certain email addresses";
    calls.sendCode.mockRejectedValueOnce(refusal("FORBIDDEN", message));
    await renderBooking(verifiedEvent);
    fillDetails();

    press("Next");

    await screen.findByText(message);
    expect(emailField().getAttribute("aria-invalid")).toBe("true");
    screen.getByRole("heading", { name: DETAILS });

    type(emailField(), ADA);
    press("Next");
    await codeField();
  });

  it("alerts on the details when the code cannot be sent", async () => {
    calls.sendCode.mockRejectedValueOnce(
      refusal("TOO_MANY_REQUESTS", "Too many tries; wait a minute")
    );
    await renderBooking(verifiedEvent);
    fillDetails();

    press("Next");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Too many tries; wait a minute");
    expect(emailField().getAttribute("aria-invalid")).not.toBe("true");
    screen.getByRole("heading", { name: DETAILS });

    press("Next");
    await codeField();
  });

  it("verifies again when the booking is refused, keeping the rest", async () => {
    calls.submit.mockRejectedValueOnce(refusal("FORBIDDEN", VERIFY_FIRST));
    await renderBooking(withForm);
    type(question("textbox", "Student number"), "A0123456X");
    await verify("About you");
    type(question("textbox", "Why robotics?"), "Robots");
    await nextTo(WHEN);
    await pickTen();

    await book();

    await atStep(DETAILS);
    await expectEmailRefused(VERIFY_FIRST);

    calls.verifyCode.mockResolvedValue({ draft: null, proof: "proof-2" });
    press("Next");
    await codeField();
    expect(calls.sendCode).toHaveBeenCalledTimes(2);
    await verifyCode();
    await atStep("About you");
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
