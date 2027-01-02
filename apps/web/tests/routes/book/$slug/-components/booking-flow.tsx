import type { TimeRange } from "@bmc/models/time-range";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import { BookingLoader } from "@/routes/book/$slug/-components/booking-loader";
import { createQueryClient } from "@/utils/query-client";

import {
  calls,
  NEW_TOKEN,
  orpcMock,
} from "../../../../components/booking/guest-orpc-mock";
import { SLUG } from "../../../../components/booking/public-event-fixture";
import {
  offering,
  TEN_TO_HALF_PAST,
} from "../../../../components/booking/time-ranges";
import { drag } from "../../../../drag";
import { isDisabled } from "../../../../is-disabled";
import { renderWithRouter } from "../../../../render-with-router";

export const TEN_LABEL = "Sat 09/01, 10:00 to 10:15";
export const WHO = "Who would you like to meet?";
export const WHEN = "When are you free?";

// The whole booking page for an event, which the organiser can then change under the guest.
export const renderBooking = async (
  event: PublicEvent,
  freeTimes: TimeRange[] = [TEN_TO_HALF_PAST]
) => {
  calls.getPublic.mockResolvedValue(event);
  calls.listTimes.mockResolvedValue(offering(...freeTimes));
  const queryClient = createQueryClient();
  const { router } = renderWithRouter(
    <BookingLoader slug={SLUG} />,
    "/",
    queryClient
  );
  await screen.findByRole("heading", { name: "Your details" });

  const refetch = async () => {
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: orpcMock.orpc.event.getPublic.key(),
      });
    });
  };

  const changeEvent = async (changed: PublicEvent) => {
    calls.getPublic.mockResolvedValue(changed);
    await refetch();
  };

  const failRefetch = async (error: Error) => {
    calls.getPublic.mockRejectedValue(error);
    await refetch();
  };

  // Booking takes the guest to their own page.
  const waitForOwnPage = async (token = NEW_TOKEN) => {
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/g/${token}`);
    });
  };

  return { changeEvent, failRefetch, router, waitForOwnPage };
};

export const type = (control: HTMLElement, value: string) => {
  fireEvent.change(control, { target: { value } });
};

export const emailField = () => screen.getByLabelText("Email");

export const fillDetails = (email = "grace@example.com") => {
  type(screen.getByLabelText("Name"), "Grace Hopper");
  type(emailField(), email);
};

export const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

export const atStep = async (name: string) =>
  await screen.findByRole("heading", { name });

export const nextTo = async (heading: string) => {
  press("Next");
  await atStep(heading);
};

export const backTo = async (heading: string) => {
  press("Back");
  await atStep(heading);
};

// The half hour from 10:00, a whole interview.
export const pickTen = async () => {
  drag(
    await screen.findByRole("button", { name: TEN_LABEL }),
    screen.getByRole("button", { name: "Sat 09/01, 10:15 to 10:30" })
  );
};

// From the times to the last step, the only one that can book.
export const toReview = async () => {
  press("Next");
  await screen.findByRole("button", { name: "Book" });
};

export const book = async () => {
  await toReview();
  press("Book");
};

// The booking has been sent this many times, counting those refused.
export const waitForSent = async (times = 1) => {
  await waitFor(() => {
    expect(calls.submit).toHaveBeenCalledTimes(times);
  });
};

export const codeField = async () =>
  await screen.findByRole<HTMLInputElement>("textbox", { name: "Code" });

// The last digit checks the code by itself.
export const verifyCode = async (code = "123456") => {
  type(await codeField(), code);
};

// The email is only text once its code is sent, so this is the way back to editing it.
export const changeEmail = async () => {
  press("Change email");
  await waitFor(() => {
    expect(document.activeElement).toBe(emailField());
  });
  expect(isDisabled(emailField())).toBe(false);
};

export const queryPrivacyNote = () =>
  screen.queryByText("The organisers and hosts of", { exact: false });

// The code has taken the email's place, and is all the step asks for.
export const expectCodeAwaited = async (email = "grace@example.com") => {
  const code = await codeField();
  screen.getByRole("heading", { name: "Check your email" });
  expect(screen.queryByRole("heading", { name: "Your details" })).toBeNull();
  expect(
    screen.getByText("We sent a code to", { exact: false }).textContent
  ).toContain(`We sent a code to ${email}`);
  screen.getByRole("button", { name: "Change email" });
  screen.getByRole("button", { name: "Send a new code" });
  expect(screen.getAllByRole("textbox")).toEqual([code]);
  expect(screen.queryByRole("button", { name: "Get code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  expect(
    screen.queryByRole("region", { name: "Verify your email" })
  ).toBeNull();
  expect(
    screen.queryByRole("region", { name: "You have a saved draft" })
  ).toBeNull();
  expect(screen.queryByText("Verified")).toBeNull();
  expect(queryPrivacyNote()).toBeNull();
};

export const expectVerified = async (email = "grace@example.com") => {
  await screen.findByText("Verified");
  screen.getByRole("heading", { name: "Your details" });
  screen.getByText("Email");
  screen.getByText(email);
  screen.getByRole("button", { name: "Change email" });
  expect(screen.queryByRole("textbox", { name: "Email" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Code" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Get code" })).toBeNull();
  expect(queryPrivacyNote()).not.toBeNull();
};

// Where codes are asked for, the details open with the email alone. This sends its code, enters
// it, and waits for the name, which a saved draft would come before.
export const verifyEmail = async (email = "grace@example.com") => {
  type(emailField(), email);
  press("Get code");
  await verifyCode();
  await screen.findByLabelText("Name");
};

export const currentStep = () =>
  screen
    .getAllByRole("listitem")
    .find((item) => item.getAttribute("aria-current") === "step")?.textContent;

// The email can be edited and holds focus, marked invalid, with the reason shown.
export const expectEmailRefused = async (message: string) => {
  await screen.findByText(message);
  await waitFor(() => {
    expect(document.activeElement).toBe(emailField());
  });
  expect(emailField().getAttribute("aria-invalid")).toBe("true");
  expect(isDisabled(emailField())).toBe(false);
};
