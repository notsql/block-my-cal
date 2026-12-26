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
import { question } from "../../../../components/booking/question-queries";
import {
  atStep,
  backTo,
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

const CHECK_EMAIL = "Check your email";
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
  await nextTo(CHECK_EMAIL);
};

const confirm = (code = "123456") => {
  type(screen.getByLabelText("Code"), code);
  press("Confirm");
};

const verify = async (heading: string) => {
  await toCode();
  confirm();
  await atStep(heading);
};

describe("verifying a guest's email", () => {
  beforeEach(() => {
    resetCalls();
    calls.sendCode.mockResolvedValue(undefined);
    calls.verifyCode.mockResolvedValue({ proof: "proof-1" });
  });

  it("emails a code before moving on from the details", async () => {
    await renderBooking(verifiedEvent);

    await toCode();

    expect(calls.sendCode.mock.calls).toEqual([[{ slug: SLUG, email: GRACE }]]);
    screen.getByText(GRACE, { exact: false });
    screen.getByRole("button", { name: "Confirm" });
    screen.getByRole("button", { name: "Send a new code" });
    screen.getByRole("button", { name: "Use a different email" });
    expect(screen.queryByRole("heading", { name: "Your details" })).toBeNull();
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(currentStep()).toBe("Details");
    expect(document.querySelector("form form")).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText("Code"));
    });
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
    screen.getByRole("heading", { name: "Your details" });

    act(() => {
      sending.resolve();
    });
    await atStep(CHECK_EMAIL);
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
    press("Book");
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

    confirm("000000");

    await screen.findByText("That code is not right");
    screen.getByRole("heading", { name: CHECK_EMAIL });

    confirm();
    await atStep(WHEN);
  });

  it("returns an address that has booked to the details", async () => {
    calls.verifyCode.mockRejectedValueOnce(refusal("CONFLICT", ALREADY_BOOKED));
    await renderBooking(verifiedEvent);
    await toCode();

    confirm();

    await atStep("Your details");
    await expectEmailRefused(ALREADY_BOOKED);
    expect(emailField()).toHaveProperty("value", GRACE);

    type(emailField(), ADA);
    await nextTo(CHECK_EMAIL);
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
    screen.getByRole("heading", { name: CHECK_EMAIL });
    expect(screen.queryByText("We sent a new code.")).toBeNull();
  });

  it("goes back for a different email, keeping the details", async () => {
    await renderBooking(withForm);
    type(question("textbox", "Student number"), "A0123456X");
    await toCode();

    press("Use a different email");

    await atStep("Your details");
    await waitFor(() => {
      expect(document.activeElement).toBe(emailField());
    });
    expect(emailField()).toHaveProperty("value", GRACE);
    expect(screen.getByLabelText("Name")).toHaveProperty(
      "value",
      "Grace Hopper"
    );
    expect(question("textbox", "Student number")).toHaveProperty(
      "value",
      "A0123456X"
    );
  });

  it("asks once per address", async () => {
    await renderBooking(verifiedEvent);
    await verify(WHEN);

    await backTo("Your details");
    await nextTo(WHEN);
    expect(calls.sendCode).toHaveBeenCalledOnce();

    await backTo("Your details");
    calls.verifyCode.mockResolvedValue({ proof: "proof-2" });
    type(emailField(), ADA);
    await nextTo(CHECK_EMAIL);
    expect(calls.sendCode.mock.lastCall).toEqual([{ slug: SLUG, email: ADA }]);
    confirm();
    await atStep(WHEN);
    await pickTen();
    press("Book");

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
    screen.getByRole("heading", { name: "Your details" });

    type(emailField(), ADA);
    await nextTo(CHECK_EMAIL);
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
    screen.getByRole("heading", { name: "Your details" });

    await nextTo(CHECK_EMAIL);
  });

  it("verifies again when the booking is refused, keeping the rest", async () => {
    calls.submit.mockRejectedValueOnce(refusal("FORBIDDEN", VERIFY_FIRST));
    await renderBooking(withForm);
    type(question("textbox", "Student number"), "A0123456X");
    await verify("About you");
    type(question("textbox", "Why robotics?"), "Robots");
    await nextTo(WHEN);
    await pickTen();

    press("Book");

    await atStep("Your details");
    await expectEmailRefused(VERIFY_FIRST);

    calls.verifyCode.mockResolvedValue({ proof: "proof-2" });
    await nextTo(CHECK_EMAIL);
    expect(calls.sendCode).toHaveBeenCalledTimes(2);
    confirm();
    await atStep("About you");
    await nextTo(WHEN);
    press("Book");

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
