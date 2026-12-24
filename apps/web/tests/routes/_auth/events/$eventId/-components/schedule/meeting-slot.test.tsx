import { screen } from "@testing-library/react";
import { it } from "vitest";

import { MeetingSlot } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-slot";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { meetingFixture } from "./meeting-fixture";

it("shows a meeting's day and time the way the person chose", async () => {
  renderWithPreferences(
    <MeetingSlot meeting={meetingFixture()} timeZone="Asia/Singapore" />,
    { dateFormat: "mdy", timeFormat: "12h" }
  );

  await screen.findByText("Sat 01/09");
  screen.getByText("10:00 am–10:30 am");
});
