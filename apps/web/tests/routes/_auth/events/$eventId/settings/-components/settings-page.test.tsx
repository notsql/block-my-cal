import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsPage } from "@/routes/_auth/events/$eventId/settings/-components/settings-page";

import { resetApi } from "../../../../../../api-fake";
import { follows } from "../../../../../../components/booking/question-queries";
import { renderWithRouter } from "../../../../../../render-with-router";
import { stubPhone } from "../../../../../../stub-phone";
import { eventFixture } from "../../-components/event-fixture";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const PAGES = [
  {
    page: "general" as const,
    heading: "General",
    text: "The event's name, dates and time zone.",
    setting: "Event name",
  },
  {
    page: "interviews" as const,
    heading: "Interviews",
    text: "How long they run, where they happen and who is on the panel.",
    setting: "Hosts per team",
  },
  {
    page: "booking" as const,
    heading: "Booking",
    text: "Who can book, and when meetings are drafted.",
    setting: "Teams a guest can pick",
  },
];

describe.each(PAGES)(
  "the $page settings page",
  ({ heading, page, setting, text }) => {
    beforeEach(() => {
      resetApi();
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const showsHeadingThenForm = async () => {
      const title = await screen.findByRole("heading", {
        level: 2,
        name: heading,
      });
      const about = screen.getByText(text);
      const control = screen.getByLabelText(setting);

      expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
      expect(follows(title, about)).toBe(true);
      expect(follows(about, control)).toBe(true);
      screen.getByRole("button", { name: "Save changes" });

      return title;
    };

    it("has its heading and text above its settings, and no back link beside the side nav", async () => {
      renderWithRouter(<SettingsPage event={eventFixture()} page={page} />);

      await showsHeadingThenForm();
      expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
    });

    it("leads back to the settings list from above the heading on a phone", async () => {
      stubPhone();
      const event = eventFixture();
      renderWithRouter(<SettingsPage event={event} page={page} />);

      const title = await showsHeadingThenForm();
      const back = screen.getByRole("link", { name: "Settings" });
      expect(back.getAttribute("href")).toBe(`/events/${event.id}/settings`);
      expect(follows(back, title)).toBe(true);
    });
  }
);
