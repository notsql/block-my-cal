import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { GuestBookingView } from "@/routes/g/$token/-components/guest-booking-view";

import { studentNumber } from "../../../../components/booking/form-fixture";
import {
  calls,
  refusal,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  MECHANICAL,
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { follows } from "../../../../components/booking/question-queries";
import {
  offering,
  openTo,
  TEN_TO_ELEVEN,
  TEN_TO_HALF_PAST,
  timeRange,
} from "../../../../components/booking/time-ranges";
import { drag } from "../../../../drag";
import { renderWithRouter } from "../../../../render-with-router";
import { guestBookingFixture, press, SENT_MEETING, TOKEN } from "../guest-page";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const WHO = "Who would you like to meet?";
const WHEN = "When are you free?";
const TEN_LABEL = "Sat 09/01, 10:00 to 10:15";
const HALF_TEN_LABEL = "Sat 09/01, 10:30 to 10:45";
const LAST_QUARTER_LABEL = "Sat 09/01, 10:45 to 11:00";
const EDIT = /^Edit/u;
const LEAVE_MEETING = /leave the meeting/u;

const MEET_URL = "https://meet.google.com/abc-defg-hij";

const renderView = (
  booking: GuestBooking = guestBookingFixture(),
  event: PublicEvent = publicEventFixture()
) =>
  renderWithRouter(
    <GuestBookingView
      booking={booking}
      event={event}
      localTimeZone="Asia/Singapore"
      token={TOKEN}
    />
  );

const stepLabels = () =>
  within(screen.getByRole("list", { name: "Steps" }))
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);

const currentSteps = () =>
  within(screen.getByRole("list", { name: "Steps" }))
    .getAllByRole("listitem")
    .filter((item) => item.getAttribute("aria-current") === "step")
    .map(({ textContent }) => textContent);

const expectFocus = async (role: "button" | "heading", name: string) => {
  await waitFor(() => {
    expect(document.activeElement).toBe(screen.getByRole(role, { name }));
  });
};

// Leaves 10:00 to 10:30 of the hour the guest booked.
const clearFromHalfTen = async () => {
  fireEvent.click(await screen.findByRole("button", { name: HALF_TEN_LABEL }));
  fireEvent.click(screen.getByRole("button", { name: LAST_QUARTER_LABEL }));
};

describe("GuestBookingView", () => {
  beforeEach(() => {
    resetCalls();
    calls.listTimes.mockResolvedValue(offering(TEN_TO_ELEVEN));
  });

  it("shows a waiting guest what they sent, part by part", async () => {
    renderView();

    await screen.findByRole("heading", { name: "We have your times" });
    const teams = screen.getByRole("region", {
      name: "Who you'd like to meet",
    });
    within(teams).getByText("Software");
    expect(within(teams).queryByText("Mechanical")).toBeNull();
    const times = screen.getByRole("region", { name: "Your times" });
    within(times).getByText("Times in Singapore Standard Time");
    within(times).getByText("Sat 09/01");
    within(times).getByText("10:00–11:00");
    expect(follows(teams, times)).toBe(true);
    expect(
      follows(times, screen.getByRole("button", { name: "Cancel booking" }))
    ).toBe(true);
  });

  it("names no team when the event has only one", async () => {
    renderView(
      guestBookingFixture(),
      publicEventFixture({ teams: [{ id: SOFTWARE, name: "Software" }] })
    );

    await screen.findByRole("region", { name: "Your times" });
    expect(screen.queryByText("Software")).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit teams" })).toBeNull();
  });

  it.each<[string, Partial<GuestBooking>]>([
    ["Times sent", { status: "submitted" }],
    ["Times sent", { status: "drafted" }],
    ["Meeting ready", { meeting: SENT_MEETING, status: "sent" }],
    ["Confirmed", { meeting: SENT_MEETING, status: "accepted" }],
  ])('has got as far as "%s" when %j', async (step, overrides) => {
    renderView(guestBookingFixture(overrides));

    await screen.findByRole("list", { name: "Steps" });
    expect(stepLabels()).toEqual(["Times sent", "Meeting ready", "Confirmed"]);
    expect(currentSteps()).toEqual([step]);
  });

  describe("editing", () => {
    it("changes the times alone, starting from the ones chosen", async () => {
      renderView(
        guestBookingFixture({
          answers: [{ itemId: studentNumber().id, value: "A0123456X" }],
        }),
        publicEventFixture({ form: [studentNumber()] })
      );
      await screen.findByRole("heading", { name: "We have your times" });

      press("Edit times");

      const halfTen = await screen.findByRole("button", {
        name: HALF_TEN_LABEL,
      });
      await expectFocus("heading", WHEN);
      expect(halfTen.getAttribute("aria-pressed")).toBe("true");
      screen.getByText("1 time on 1 day");
      expect(screen.queryByRole("heading", { name: WHO })).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
      await clearFromHalfTen();
      press("Save");

      await screen.findByRole("heading", { name: "We have your times" });
      expect(calls.changeSlots.mock.calls).toEqual([
        [{ token: TOKEN, teamIds: [SOFTWARE], times: [TEN_TO_HALF_PAST] }],
      ]);
      await expectFocus("button", "Edit times");
    });

    it("changes the teams, then the times, and saves them together", async () => {
      renderView();
      await screen.findByRole("heading", { name: "We have your times" });

      press("Edit teams");
      await expectFocus("heading", WHO);
      expect(screen.queryByRole("heading", { name: WHEN })).toBeNull();
      fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));
      press("Next");

      await expectFocus("heading", WHEN);
      expect(screen.queryByRole("heading", { name: WHO })).toBeNull();
      await screen.findByRole("button", { name: TEN_LABEL });
      expect(calls.changeSlots).not.toHaveBeenCalled();
      press("Save");

      await screen.findByRole("heading", { name: "We have your times" });
      expect(calls.changeSlots.mock.calls).toEqual([
        [
          {
            token: TOKEN,
            teamIds: [MECHANICAL, SOFTWARE],
            times: [TEN_TO_ELEVEN],
          },
        ],
      ]);
      await expectFocus("button", "Edit teams");
    });

    it("saves nothing on the way Back", async () => {
      renderView();
      await screen.findByRole("heading", { name: "We have your times" });

      press("Edit times");
      fireEvent.click(
        await screen.findByRole("button", { name: HALF_TEN_LABEL })
      );
      press("Back");

      await screen.findByText("10:00–11:00");
      await expectFocus("button", "Edit times");
      press("Edit times");
      const halfTen = await screen.findByRole("button", {
        name: HALF_TEN_LABEL,
      });
      expect(halfTen.getAttribute("aria-pressed")).toBe("true");
      expect(calls.changeSlots).not.toHaveBeenCalled();
    });

    it("stays open with the picks when saving fails", async () => {
      calls.changeSlots.mockRejectedValueOnce(
        refusal("CONFLICT", "Those times are no longer free")
      );
      renderView();
      await screen.findByRole("heading", { name: "We have your times" });
      press("Edit times");
      await clearFromHalfTen();

      press("Save");

      await waitFor(() => {
        expect(calls.changeSlots).toHaveBeenCalledOnce();
      });
      await screen.findByText("1 time on 1 day");
      screen.getByText("10:00–10:30");
      screen.getByRole("heading", { name: WHEN });
    });
  });

  it("keeps a time off the quarter hour as it is when another is added", async () => {
    const early = timeRange("09:10", "09:55");
    const event = publicEventFixture({ slotMinutes: 45 });
    calls.listTimes.mockResolvedValue(
      offering(early, timeRange("14:00", "16:00"))
    );
    renderView(guestBookingFixture({ event, times: [early] }), event);
    await screen.findByText("09:10–09:55");

    press("Edit times");
    const first = await screen.findByRole("button", {
      name: "Sat 09/01, 09:00 to 09:15",
    });
    expect(first.getAttribute("aria-pressed")).toBe("true");
    drag(
      screen.getByRole("button", { name: "Sat 09/01, 14:00 to 14:15" }),
      screen.getByRole("button", { name: "Sat 09/01, 14:30 to 14:45" })
    );
    screen.getByText("2 times on 1 day");
    press("Save");

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls).toEqual([
        [
          {
            token: TOKEN,
            teamIds: [SOFTWARE],
            times: [early, timeRange("14:00", "14:45")],
          },
        ],
      ]);
    });
  });

  it("saves nothing when no time left is long enough", async () => {
    renderView(guestBookingFixture({ times: [TEN_TO_HALF_PAST] }));
    await screen.findByRole("heading", { name: "We have your times" });
    press("Edit times");
    fireEvent.click(await screen.findByRole("button", { name: TEN_LABEL }));

    press("Save");

    await screen.findByText("Pick at least 30 minutes in a row.");
    await expectFocus("heading", WHEN);
    expect(calls.changeSlots).not.toHaveBeenCalled();
  });

  it("saves times nobody is free for yet when no time is free", async () => {
    const event = publicEventFixture({ teams: [] });
    calls.listTimes.mockResolvedValue(openTo(TEN_TO_ELEVEN));
    renderView(
      guestBookingFixture({
        event,
        times: [TEN_TO_HALF_PAST],
        status: "unassigned",
        teamIds: [],
      }),
      event
    );

    await screen.findByText(
      "No interviewers are free yet. Pick every time you could make, and the organiser will find you a meeting."
    );
    expect(calls.listTimes.mock.calls[0]?.[0]).toEqual({
      slug: SLUG,
      teamIds: [],
      token: TOKEN,
    });
    const ten = screen.getByRole("button", {
      name: TEN_LABEL,
    });
    expect(ten.getAttribute("aria-pressed")).toBe("true");
    drag(
      screen.getByRole("button", { name: HALF_TEN_LABEL }),
      screen.getByRole("button", { name: LAST_QUARTER_LABEL })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save times" }));

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
        token: TOKEN,
        teamIds: [],
        times: [TEN_TO_ELEVEN],
      });
    });
  });

  describe("invited by email only", () => {
    const nameless = guestBookingFixture({
      name: "",
      times: [TEN_TO_HALF_PAST],
      status: "invited",
    });

    const save = async () => {
      // The picked time counts once the times on offer have loaded.
      await screen.findByRole("button", { name: TEN_LABEL });
      fireEvent.click(screen.getByRole("button", { name: "Save times" }));
    };

    it("asks for the guest's name above the choices", async () => {
      renderView(nameless);

      const name = await screen.findByRole("textbox", { name: "Your name" });
      expect(name.getAttribute("autocomplete")).toBe("name");
      expect(
        name.compareDocumentPosition(
          screen.getByRole("checkbox", { name: "Software" })
        )
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      screen.getByText(
        "Pick who you'd like to meet and every time that works for you."
      );
    });

    it("sends the name, trimmed, with the times", async () => {
      renderView(nameless);

      fireEvent.change(
        await screen.findByRole("textbox", { name: "Your name" }),
        { target: { value: "  Grace Hopper " } }
      );
      await save();

      await waitFor(() => {
        expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
          token: TOKEN,
          name: "Grace Hopper",
          teamIds: [SOFTWARE],
          times: [TEN_TO_HALF_PAST],
        });
      });
    });

    it.each([
      ["no name", ""],
      ["a blank name", "   "],
    ])("sends nothing with %s", async (_case, value) => {
      renderView(nameless);

      fireEvent.change(
        await screen.findByRole("textbox", { name: "Your name" }),
        { target: { value } }
      );
      await save();

      await screen.findByText("Enter your name");
      expect(calls.changeSlots).not.toHaveBeenCalled();
    });
  });

  it("does not ask an invited guest whose name is known for it", async () => {
    renderView(
      guestBookingFixture({
        name: "Grace",
        times: [TEN_TO_HALF_PAST],
        status: "invited",
      })
    );

    await screen.findByText(
      "Hi Grace, pick who you'd like to meet and every time that works for you."
    );
    expect(screen.queryByRole("textbox", { name: "Your name" })).toBeNull();
    await screen.findByRole("button", { name: TEN_LABEL });
    fireEvent.click(screen.getByRole("button", { name: "Save times" }));

    await waitFor(() => {
      expect(calls.changeSlots).toHaveBeenCalledOnce();
    });
    expect(Object.keys(calls.changeSlots.mock.calls[0]?.[0])).not.toContain(
      "name"
    );
  });

  it("asks an invited guest for their times straight away", async () => {
    renderView(
      guestBookingFixture({ status: "invited", times: [], teamIds: [] })
    );

    await screen.findByRole("heading", { name: "Choose your times" });
    screen.getByRole("checkbox", { name: "Software" });
    screen.getByRole("button", { name: "Save times" });
  });

  it.each(["invited", "unassigned"] as const)(
    "puts cancelling below the form of an %s guest, with no steps yet",
    async (status) => {
      renderView(guestBookingFixture({ status }));

      const save = await screen.findByRole("button", { name: "Save times" });
      expect(
        follows(save, screen.getByRole("button", { name: "Cancel booking" }))
      ).toBe(true);
      expect(screen.queryByRole("list", { name: "Steps" })).toBeNull();
    }
  );

  it("asks for new times when no meeting fitted", async () => {
    renderView(guestBookingFixture({ status: "unassigned" }));

    await screen.findByRole("heading", { name: "Choose new times" });
    screen.getByRole("button", { name: "Save times" });
  });

  it("accepts a sent meeting", async () => {
    renderView(guestBookingFixture({ status: "sent", meeting: SENT_MEETING }));

    await screen.findByRole("heading", { name: "Your meeting is ready" });
    screen.getByText("Sat 09/01/2027, 10:00–10:30");
    const place = screen.getByText("Seminar Room 1");
    screen.getByText("Singapore Standard Time");
    const times = screen.getByRole("region", { name: "Your times" });
    within(times).getByText("10:00–11:00");
    expect(follows(place, times)).toBe(true);
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Accept meeting" }));

    await waitFor(() => {
      expect(calls.accept.mock.calls[0]?.[0]).toEqual({ token: TOKEN });
    });
  });

  it("confirms an accepted meeting", async () => {
    renderView(
      guestBookingFixture({ status: "accepted", meeting: SENT_MEETING })
    );

    await screen.findByRole("heading", { name: "You're confirmed" });
    expect(screen.queryByRole("button", { name: "Accept meeting" })).toBeNull();
  });

  it("offers to add an accepted meeting to the guest's own calendar", async () => {
    renderView(
      guestBookingFixture({ status: "accepted", meeting: SENT_MEETING })
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Add to calendar" })
    );

    const google = await screen.findByRole("menuitem", {
      name: "Google Calendar",
    });
    const params = new URL(google.getAttribute("href") ?? "").searchParams;
    expect(params.get("text")).toBe("Robotics Society Recruitment");
    expect(params.get("dates")).toBe("20270109T020000Z/20270109T023000Z");
    expect(params.get("location")).toBe("Seminar Room 1");
    screen.getByRole("menuitem", { name: "Outlook" });
    const ics = screen.getByRole("menuitem", { name: "Download .ics" });
    expect(ics.getAttribute("download")).toBe(
      "robotics-society-recruitment.ics"
    );
    expect(decodeURIComponent(ics.getAttribute("href") ?? "")).toContain(
      "DTSTART:20270109T020000Z"
    );
  });

  it("still offers to add it when the organiser's calendar has sent an invite", async () => {
    renderView(
      guestBookingFixture({
        status: "accepted",
        meeting: { ...SENT_MEETING, onOrganiserCalendar: true },
      })
    );

    await screen.findByText(
      "We've told your hosts you're coming. Your calendar invite is in your inbox."
    );
    screen.getByRole("button", { name: "Add to calendar" });
  });

  it("links to the Meet call once the meeting has one", async () => {
    renderView(
      guestBookingFixture({
        status: "accepted",
        meeting: {
          ...SENT_MEETING,
          format: "online",
          roomName: null,
          meetUrl: MEET_URL,
          onOrganiserCalendar: true,
        },
      })
    );

    const join = await screen.findByRole("link", { name: "Join meeting" });
    expect(join.getAttribute("href")).toBe(MEET_URL);
    expect(join.getAttribute("rel")).toBe("noopener");
  });

  it("offers no calendar or Meet link before the guest accepts", async () => {
    renderView(
      guestBookingFixture({
        status: "sent",
        meeting: { ...SENT_MEETING, meetUrl: MEET_URL },
      })
    );

    await screen.findByRole("heading", { name: "Your meeting is ready" });
    expect(
      screen.queryByRole("button", { name: "Add to calendar" })
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "Join meeting" })).toBeNull();
  });

  it("cancels after asking, saying the guest leaves their meeting", async () => {
    renderView(guestBookingFixture({ status: "sent", meeting: SENT_MEETING }));

    fireEvent.click(
      await screen.findByRole("button", { name: "Cancel booking" })
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Cancel your booking?",
    });
    within(dialog).getByText(LEAVE_MEETING);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Cancel booking" })
    );

    await waitFor(() => {
      expect(calls.cancel.mock.calls[0]?.[0]).toEqual({ token: TOKEN });
    });
  });

  it("offers nothing more once cancelled", async () => {
    renderView(guestBookingFixture({ status: "cancelled" }));

    await screen.findByRole("heading", { name: "Your booking is cancelled" });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("list", { name: "Steps" })).toBeNull();
  });

  it("stops changes once the event stops taking choices", async () => {
    renderView(guestBookingFixture(), publicEventFixture({ status: "closed" }));

    await screen.findByRole("region", { name: "Your times" });
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
    screen.getByRole("button", { name: "Cancel booking" });
  });

  describe("when the organiser does not let guests change a booking", () => {
    const fixed = publicEventFixture({
      allowLateChanges: true,
      changeScope: "nothing",
    });

    it.each(["submitted", "drafted"] as const)(
      "offers a %s guest no way to change it, only to cancel",
      async (status) => {
        renderView(guestBookingFixture({ status }), fixed);

        await screen.findByRole("region", { name: "Your times" });
        expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
        screen.getByRole("button", { name: "Cancel booking" });
      }
    );

    it.each(["invited", "unassigned"] as const)(
      "still takes the times of an %s guest",
      async (status) => {
        renderView(guestBookingFixture({ status }), fixed);

        await screen.findByRole("button", {
          name: TEN_LABEL,
        });
        fireEvent.click(screen.getByRole("button", { name: "Save times" }));

        await waitFor(() => {
          expect(calls.changeSlots).toHaveBeenCalledOnce();
        });
      }
    );
  });

  describe.each(["immediate", "bulk"] as const)(
    "after the deadline in %s mode",
    (mode) => {
      const closed = (allowLateChanges: boolean) =>
        publicEventFixture({
          allowLateChanges,
          bulkDeadline: new Date("2020-01-20T10:00:00Z"),
          mode,
        });
      const CHOICES_CLOSED =
        "This event has stopped taking choices, so we can't take your times now.";

      it("offers no way to change times unless that is allowed", async () => {
        renderView(guestBookingFixture(), closed(false));

        await screen.findByRole("region", { name: "Your times" });
        screen.getByText(
          "The organiser confirms your meeting, and we email you when they do."
        );
        expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
        screen.getByRole("button", { name: "Cancel booking" });
      });

      it("changes a booked guest's times when allowed, asking for slots with their token", async () => {
        renderView(guestBookingFixture(), closed(true));

        fireEvent.click(
          await screen.findByRole("button", { name: "Edit times" })
        );
        await clearFromHalfTen();
        fireEvent.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => {
          expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
            token: TOKEN,
            teamIds: [SOFTWARE],
            times: [TEN_TO_HALF_PAST],
          });
        });
        expect(calls.listTimes).toHaveBeenCalledWith({
          slug: SLUG,
          teamIds: [SOFTWARE],
          token: TOKEN,
        });
      });

      it("asks for new times when no meeting fitted, if allowed", async () => {
        renderView(guestBookingFixture({ status: "unassigned" }), closed(true));

        await screen.findByRole("heading", { name: "Choose new times" });
        await waitFor(() => {
          expect(calls.listTimes).toHaveBeenCalledWith({
            slug: SLUG,
            teamIds: [SOFTWARE],
            token: TOKEN,
          });
        });
      });

      it.each([true, false])(
        "tells an invited guest choices are closed, whatever others can change (%s)",
        async (allowLateChanges) => {
          renderView(
            guestBookingFixture({
              times: [],
              status: "invited",
              teamIds: [],
            }),
            closed(allowLateChanges)
          );

          await screen.findByRole("heading", { name: "Choices are closed" });
          screen.getByText(CHOICES_CLOSED);
          screen.getByRole("button", { name: "Cancel booking" });
          expect(
            screen.queryByRole("button", { name: "Save times" })
          ).toBeNull();
          expect(calls.listTimes).not.toHaveBeenCalled();
        }
      );
    }
  );
});
