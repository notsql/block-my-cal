import { screen, within } from "@testing-library/react";
import { describe, it } from "vitest";

import { EventDashboard } from "@/routes/_auth/events/$eventId/-components/event-dashboard";

import { renderWithRouter } from "../../../../../render-with-router";

describe("EventDashboard", () => {
  it("shows where guests stand, each host's load and what needs attention", async () => {
    renderWithRouter(
      <EventDashboard
        dashboard={{
          guestCounts: {
            invited: 0,
            submitted: 4,
            drafted: 2,
            sent: 1,
            accepted: 3,
            unassigned: 1,
            cancelled: 0,
          },
          hostLoads: [
            { email: "ada@example.com", meetingCount: 5, memberId: "mbr_1" },
          ],
          meetingsNeedingAttention: ["mtg_1", "mtg_2"],
        }}
      />
    );

    const guests = within(
      await screen.findByRole("region", { name: "Guests" })
    );
    guests.getByText("Waiting for a meeting");
    guests.getByText("4");
    within(screen.getByRole("region", { name: "Hosts" })).getByText(
      "ada@example.com"
    );
    screen.getByText("2 meetings need your attention");
  });
});
