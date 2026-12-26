import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { GuestBookingView } from "@/routes/g/$token/-components/guest-booking-view";

import {
  DATES,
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
import { renderWithRouter } from "../../../../render-with-router";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const TEN = new Date("2027-01-09T02:00:00Z");
const ZONE = "Times in Singapore Standard Time";
const NO_TEAM_FACTS = [DATES, "30 minutes", "Online", ZONE];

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
    calls.slots.mockResolvedValue([TEN]);
  });

  it("follow the teams chosen", async () => {
    const heading = await renderInvited();

    expect(factTexts(YOUR_MEETING)).toEqual(NO_TEAM_FACTS);
    expect(
      follows(heading, screen.getByRole("list", { name: YOUR_MEETING }))
    ).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));

    await waitFor(() => {
      expect(factTexts(YOUR_MEETING)).toEqual(
        NO_TEAM_FACTS.toSpliced(3, 0, "With Mechanical and Software")
      );
    });
    await screen.findByText(
      "Showing times when Mechanical and Software are both free."
    );
  });

  it("show while the times load", async () => {
    calls.slots.mockReturnValue(Promise.withResolvers<Date[]>().promise);
    await renderInvited(publicEventFixture({ teams: [] }));

    await waitFor(() => {
      expect(calls.slots).toHaveBeenCalled();
    });
    expect(factTexts(YOUR_MEETING)).toEqual(NO_TEAM_FACTS);
  });

  it("show when the times fail to load", async () => {
    calls.slots.mockRejectedValue(refusal("BAD_REQUEST", "No times for you"));
    await renderInvited(publicEventFixture({ teams: [] }));

    await screen.findByText("No times for you");
    expect(factTexts(YOUR_MEETING)).toEqual(NO_TEAM_FACTS);
  });

  it("show when no times are free", async () => {
    calls.slots.mockResolvedValue([]);
    await renderInvited(publicEventFixture({ teams: [] }));

    await screen.findByText(
      "No times are free right now. Try the link again later."
    );
    expect(factTexts(YOUR_MEETING)).toEqual(NO_TEAM_FACTS);
  });
});

describe("the event details under its name on a guest's page", () => {
  const MEETING = {
    endsAt: new Date("2027-01-09T02:30:00Z"),
    format: "online",
    meetUrl: null,
    onOrganiserCalendar: false,
    roomName: null,
    startsAt: TEN,
  } as const;

  const expectDetails = () => {
    expect(factTexts(EVENT_DETAILS)).toEqual([
      DATES,
      "30 minutes",
      "Online",
      "Singapore Time",
    ]);
  };

  beforeEach(() => {
    resetCalls();
    calls.slots.mockResolvedValue([TEN]);
  });

  it.each<[string, string, Partial<GuestBooking>]>([
    ["an invited guest first chooses", "Choose your times", {}],
    [
      "a guest chooses again after no meeting fitted",
      "Choose new times",
      { slotStarts: [TEN], status: "unassigned" },
    ],
  ])("are absent while %s", async (_case, heading, overrides) => {
    renderGuest(publicEventFixture({ teams: [] }), overrides);

    await screen.findByRole("heading", { name: heading });
    screen.getByRole("heading", {
      level: 1,
      name: "Robotics Society Recruitment",
    });
    expect(queryFacts(EVENT_DETAILS)).toBeNull();
    expect(factTexts(YOUR_MEETING)).toEqual(NO_TEAM_FACTS);
  });

  it("show with the times chosen, and while changing them", async () => {
    renderGuest(publicEventFixture({ teams: [] }), {
      slotStarts: [TEN],
      status: "submitted",
    });

    await screen.findByRole("heading", { name: "We have your times" });
    expectDetails();

    fireEvent.click(screen.getByRole("button", { name: "Change times" }));
    await screen.findByRole("heading", { name: "Change your times" });
    expectDetails();
    expect(factTexts(YOUR_MEETING)).toEqual(NO_TEAM_FACTS);
  });

  it.each<[string, string, Partial<GuestBooking>]>([
    [
      "their meeting is sent",
      "Your meeting is ready",
      { meeting: MEETING, status: "sent" },
    ],
    [
      "they have accepted it",
      "You're confirmed",
      { meeting: MEETING, status: "accepted" },
    ],
    [
      "they have cancelled",
      "Your booking is cancelled",
      { status: "cancelled" },
    ],
  ])("show when %s", async (_case, heading, overrides) => {
    renderGuest(publicEventFixture(), overrides);

    await screen.findByRole("heading", { name: heading });
    expectDetails();
  });

  it.each(["invited", "unassigned"] as const)(
    "show when choices are closed to an %s guest",
    async (status) => {
      renderGuest(publicEventFixture({ status: "closed" }), { status });

      await screen.findByRole("heading", { name: "Choices are closed" });
      expectDetails();
    }
  );
});

it("shows an example in a question with a format, and none in the others", async () => {
  resetCalls();
  calls.slots.mockResolvedValue([TEN]);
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
