import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { BookingContent } from "@/routes/book/$slug/-components/booking-content";
import { GuestBookingView } from "@/routes/g/$token/-components/guest-booking-view";
import { createQueryClient } from "@/utils/query-client";

import {
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../components/booking/public-event-fixture";
import { renderWithRouter } from "../render-with-router";
import { signedInAs } from "../session-at-navigation";

const AMERICAN = {
  dateFormat: "mdy",
  timeFormat: "12h",
  weekStart: "sunday",
};
const ZONE = "Asia/Singapore";
const CLOSES = /08\/01\/2099 18:05/u;

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), useSession: vi.fn() },
}));

vi.mock("@/utils/orpc", () => {
  const mutation = () => ({ mutationOptions: (options: object) => options });

  return {
    orpc: {
      guestSlot: {
        list: {
          queryOptions: ({ input }: { input: object }) => ({
            queryKey: ["guestSlot", "list", input],
            queryFn: () => [],
          }),
        },
      },
      guestBooking: {
        accept: mutation(),
        cancel: mutation(),
        changeSlots: mutation(),
        getMine: { key: () => ["guestBooking", "getMine"] },
        submit: mutation(),
      },
    },
  };
});

const event = publicEventFixture({
  mode: "bulk",
  bulkDeadline: new Date("2099-01-08T10:05:00Z"),
});

// Somebody who chose other formats, moving from their own screens to a guest page.
const signedInQueryClient = async () => {
  const queryClient = createQueryClient();
  await currentSession(queryClient);

  return queryClient;
};

beforeEach(() => {
  const session = signedInAs("ada@example.com", "Ada", true, {
    preferences: AMERICAN,
  });
  vi.mocked(authClient.getSession).mockReset().mockResolvedValue(session);
  vi.mocked(authClient.useSession)
    .mockReset()
    .mockReturnValue({ ...(session as object), isPending: false } as never);
});

describe("guest pages keep to DD/MM/YYYY and 24-hour times for a signed-in visitor", () => {
  it("on the booking page", async () => {
    renderWithRouter(
      <BookingContent event={{ ...event, teams: [] }} localTimeZone={ZONE} />,
      `/book/${SLUG}`,
      await signedInQueryClient()
    );

    fireEvent.change(await screen.findByLabelText("Name"), {
      target: { value: "Ada" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await screen.findByRole("heading", { name: "When are you free?" });
    screen.getByText("09/01/2027 – 23/01/2027");
    screen.getByText(CLOSES);
  });

  it("on a guest's own page", async () => {
    renderWithRouter(
      <GuestBookingView
        booking={{
          email: "grace@example.com",
          event,
          eventName: event.name,
          meeting: null,
          name: "Grace Hopper",
          publicSlug: SLUG,
          slotStarts: [new Date("2027-01-09T02:00:00Z")],
          status: "submitted",
          teamIds: [SOFTWARE],
        }}
        event={event}
        localTimeZone={ZONE}
        token="tok_abc"
      />,
      "/g/tok_abc",
      await signedInQueryClient()
    );

    await screen.findByText("Sat 09/01");
    screen.getByText("10:00");
  });
});
