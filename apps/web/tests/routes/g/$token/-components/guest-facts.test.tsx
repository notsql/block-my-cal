import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { GuestBookingView } from "@/routes/g/$token/-components/guest-booking-view";

import {
  EVENT_DETAILS,
  factTexts,
  queryFacts,
  YOUR_MEETING,
} from "../../../../components/booking/fact-queries";
import {
  motivation,
  STUDENT_PATTERN,
  studentNumber,
} from "../../../../components/booking/form-fixture";
import {
  calls,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import { getMessage } from "../../../../components/booking/message-queries";
import {
  publicEventFixture,
  SLUG,
} from "../../../../components/booking/public-event-fixture";
import {
  follows,
  question,
} from "../../../../components/booking/question-queries";
import {
  offering,
  TEN_TO_HALF_PAST,
} from "../../../../components/booking/time-ranges";
import { renderWithRouter } from "../../../../render-with-router";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const TEN = new Date("2027-01-09T02:00:00Z");
const ZONE = "Times in Singapore Standard Time";

// A guest's page: one invited to choose their first times, unless told otherwise.
const renderGuest = (
  event: PublicEvent = publicEventFixture(),
  overrides: Partial<GuestBooking> = {}
) => {
  renderWithRouter(
    <GuestBookingView
      booking={{
        answers: [],
        email: "grace@example.com",
        event,
        eventName: event.name,
        meeting: null,
        name: "Grace Hopper",
        publicSlug: SLUG,
        slotStarts: [],
        status: "invited",
        teamIds: [],
        times: [],
        ...overrides,
      }}
      event={event}
      localTimeZone="Asia/Singapore"
      token="tok_abc"
    />,
    "/",
    // A failure shows at once, not after retries.
    new QueryClient({ defaultOptions: { queries: { retry: false } } })
  );
};

const renderInvited = async (event?: PublicEvent) => {
  renderGuest(event);

  return await screen.findByRole("heading", { name: "When are you free?" });
};

describe("the facts beside an invited guest's times", () => {
  beforeEach(() => {
    resetCalls();
    calls.listTimes.mockResolvedValue(offering(TEN_TO_HALF_PAST));
  });

  it("follow the teams chosen", async () => {
    const heading = await renderInvited();

    expect(factTexts(YOUR_MEETING)).toEqual([ZONE]);
    expect(
      follows(heading, screen.getByRole("list", { name: YOUR_MEETING }))
    ).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));

    await waitFor(() => {
      expect(factTexts(YOUR_MEETING)).toEqual([
        "With Mechanical and Software",
        ZONE,
      ]);
    });
    await screen.findByText(
      "Showing times when Mechanical and Software are both free."
    );
  });
});

describe("the event's details on a guest's page", () => {
  const MEETING = {
    endsAt: new Date("2027-01-09T02:30:00Z"),
    format: "online",
    meetUrl: null,
    onOrganiserCalendar: false,
    roomName: null,
    startsAt: TEN,
  } as const;

  beforeEach(() => {
    resetCalls();
    calls.listTimes.mockResolvedValue(offering(TEN_TO_HALF_PAST));
  });

  it.each<[string, Partial<GuestBooking>]>([
    ["Choose your times", {}],
    ["We have your times", { status: "submitted", times: [TEN_TO_HALF_PAST] }],
    ["Your meeting is ready", { meeting: MEETING, status: "sent" }],
    ["You're confirmed", { meeting: MEETING, status: "accepted" }],
    ["Your booking is cancelled", { status: "cancelled" }],
  ])('are only when it closes, at "%s"', async (heading, overrides) => {
    renderGuest(
      publicEventFixture({ bulkDeadline: new Date("2099-01-20T10:00:00Z") }),
      overrides
    );

    await screen.findByRole("heading", { name: heading });
    expect(queryFacts(EVENT_DETAILS)).toBeNull();
    getMessage("Closes 20/01/2099, 18:00 (Singapore Standard Time)");
  });
});

it("shows an example in a question with a format, and none in the others", async () => {
  resetCalls();
  calls.listTimes.mockResolvedValue(offering(TEN_TO_HALF_PAST));
  await renderInvited(
    publicEventFixture({
      form: [studentNumber({ pattern: STUDENT_PATTERN }), motivation()],
    })
  );

  expect(question("textbox", "Student number")).toHaveProperty(
    "placeholder",
    "Like A0000000A"
  );
  expect(question("textbox", "Why robotics?")).toHaveProperty(
    "placeholder",
    ""
  );
});
