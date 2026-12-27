import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { GuestBookingView } from "@/routes/g/$token/-components/guest-booking-view";

import {
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { renderWithRouter } from "../../../../render-with-router";

const { calls } = vi.hoisted(() => ({
  calls: {
    accept: vi.fn(),
    cancel: vi.fn(),
    changeSlots: vi.fn(),
    slots: vi.fn(),
  },
}));

vi.mock("@/utils/orpc", () => {
  const mutation = (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  });

  return {
    orpc: {
      guestSlot: {
        list: {
          queryOptions: ({ input }: { input: object }) => ({
            queryKey: ["guestSlot", "list", input],
            queryFn: () => calls.slots(input),
          }),
        },
      },
      guestBooking: {
        accept: mutation(calls.accept),
        cancel: mutation(calls.cancel),
        changeSlots: mutation(calls.changeSlots),
        getMine: { key: () => ["guestBooking", "getMine"] },
      },
    },
  };
});

const TOKEN = "tok_abc";
const TEN = new Date("2027-01-09T02:00:00Z");
const HALF_TEN = new Date("2027-01-09T02:30:00Z");
const YOUR_TIMES = /^Your times/u;
const CHANGE = /^Change/u;
const LEAVE_MEETING = /leave the meeting/u;

const bookingFixture = (
  overrides: Partial<GuestBooking> = {}
): GuestBooking => ({
  email: "grace@example.com",
  eventName: "Robotics Society Recruitment",
  meeting: null,
  name: "Grace Hopper",
  publicSlug: SLUG,
  slotStarts: [TEN, HALF_TEN],
  status: "submitted",
  teamIds: [SOFTWARE],
  event: publicEventFixture(),
  ...overrides,
});

const sentMeeting = {
  startsAt: TEN,
  endsAt: HALF_TEN,
  format: "in_person" as const,
  roomName: "Seminar Room 1",
  meetUrl: null,
  onOrganiserCalendar: false,
};

const MEET_URL = "https://meet.google.com/abc-defg-hij";

const renderView = (
  booking: GuestBooking = bookingFixture(),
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

describe("GuestBookingView", () => {
  beforeEach(() => {
    calls.accept.mockReset().mockResolvedValue({});
    calls.cancel.mockReset().mockResolvedValue({});
    calls.changeSlots.mockReset().mockResolvedValue({});
    calls.slots.mockReset().mockResolvedValue([TEN, HALF_TEN]);
  });

  it("shows the times and teams a guest chose, once asked", async () => {
    renderView();

    await screen.findByRole("heading", { name: "We have your times" });
    expect(screen.queryByRole("heading", { name: YOUR_TIMES })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "View what you sent" }));

    await screen.findByRole("heading", { name: YOUR_TIMES });
    screen.getByText("Software");
    screen.getByText("Sat 09/01");
    screen.getByText("10:00, 10:30");
  });

  it("changes the times, starting from the ones chosen", async () => {
    renderView();

    fireEvent.click(
      await screen.findByRole("button", { name: "Change times" })
    );
    const halfTen = await screen.findByRole("button", {
      name: "Sat 09/01, 10:30 to 11:00",
    });
    expect(halfTen.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(halfTen);
    fireEvent.click(screen.getByRole("button", { name: "Save times" }));

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
        token: TOKEN,
        teamIds: [SOFTWARE],
        slotStarts: [TEN],
      });
    });
  });

  describe("invited by email only", () => {
    const nameless = bookingFixture({
      name: "",
      slotStarts: [TEN],
      status: "invited",
    });

    const save = async () => {
      // The picked time counts once the times on offer have loaded.
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" });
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
          slotStarts: [TEN],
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
      bookingFixture({ name: "Grace", slotStarts: [TEN], status: "invited" })
    );

    await screen.findByText(
      "Hi Grace, pick who you'd like to meet and every time that works for you."
    );
    expect(screen.queryByRole("textbox", { name: "Your name" })).toBeNull();
    await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" });
    fireEvent.click(screen.getByRole("button", { name: "Save times" }));

    await waitFor(() => {
      expect(calls.changeSlots).toHaveBeenCalledOnce();
    });
    expect(Object.keys(calls.changeSlots.mock.calls[0]?.[0])).not.toContain(
      "name"
    );
  });

  it("changes the times of an event with no teams", async () => {
    const event = publicEventFixture({ teams: [] });
    renderView(bookingFixture({ event, teamIds: [] }), event);

    await screen.findByRole("heading", { name: "We have your times" });
    fireEvent.click(screen.getByRole("button", { name: "View what you sent" }));
    await screen.findByRole("heading", { name: YOUR_TIMES });
    expect(screen.queryByRole("heading", { name: "Meeting" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Change times" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, 10:30 to 11:00" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save times" }));

    await waitFor(() => {
      expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
        token: TOKEN,
        teamIds: [],
        slotStarts: [TEN],
      });
    });
  });

  it("keeps count of the times while changing them", async () => {
    renderView();

    fireEvent.click(
      await screen.findByRole("button", { name: "Change times" })
    );

    await screen.findByText("2 times on 1 day");
  });

  it("asks an invited guest for their times straight away", async () => {
    renderView(
      bookingFixture({ status: "invited", slotStarts: [], teamIds: [] })
    );

    await screen.findByRole("heading", { name: "Choose your times" });
    screen.getByRole("checkbox", { name: "Software" });
    screen.getByRole("button", { name: "Save times" });
  });

  it("asks for new times when no meeting fitted", async () => {
    renderView(bookingFixture({ status: "unassigned" }));

    await screen.findByRole("heading", { name: "Choose new times" });
    screen.getByRole("button", { name: "Save times" });
  });

  it("accepts a sent meeting", async () => {
    renderView(bookingFixture({ status: "sent", meeting: sentMeeting }));

    await screen.findByRole("heading", { name: "Your meeting is ready" });
    screen.getByText("Sat 09/01/2027, 10:00–10:30");
    screen.getByText("Seminar Room 1");
    expect(screen.queryByRole("button", { name: "Change times" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Accept meeting" }));

    await waitFor(() => {
      expect(calls.accept.mock.calls[0]?.[0]).toEqual({ token: TOKEN });
    });
  });

  it("confirms an accepted meeting", async () => {
    renderView(bookingFixture({ status: "accepted", meeting: sentMeeting }));

    await screen.findByRole("heading", { name: "You're confirmed" });
    expect(screen.queryByRole("button", { name: "Accept meeting" })).toBeNull();
  });

  it("offers to add an accepted meeting to the guest's own calendar", async () => {
    renderView(bookingFixture({ status: "accepted", meeting: sentMeeting }));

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
      bookingFixture({
        status: "accepted",
        meeting: { ...sentMeeting, onOrganiserCalendar: true },
      })
    );

    await screen.findByText(
      "We've told your hosts you're coming. Your calendar invite is in your inbox."
    );
    screen.getByRole("button", { name: "Add to calendar" });
  });

  it("links to the Meet call once the meeting has one", async () => {
    renderView(
      bookingFixture({
        status: "accepted",
        meeting: {
          ...sentMeeting,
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
      bookingFixture({
        status: "sent",
        meeting: { ...sentMeeting, meetUrl: MEET_URL },
      })
    );

    await screen.findByRole("heading", { name: "Your meeting is ready" });
    expect(
      screen.queryByRole("button", { name: "Add to calendar" })
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "Join meeting" })).toBeNull();
  });

  it("cancels after asking, saying the guest leaves their meeting", async () => {
    renderView(bookingFixture({ status: "sent", meeting: sentMeeting }));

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
    renderView(bookingFixture({ status: "cancelled" }));

    await screen.findByRole("heading", { name: "Your booking is cancelled" });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("stops changes once the event stops taking choices", async () => {
    renderView(bookingFixture(), publicEventFixture({ status: "closed" }));

    await screen.findByRole("heading", { name: "We have your times" });
    expect(screen.queryByRole("button", { name: "Change times" })).toBeNull();
    screen.getByRole("button", { name: "Cancel booking" });
  });

  describe("when the organiser does not let guests change a booking", () => {
    const fixed = publicEventFixture({
      allowChanges: false,
      allowLateChanges: true,
    });

    it.each(["submitted", "drafted"] as const)(
      "offers a %s guest no way to change it, only to cancel",
      async (status) => {
        renderView(bookingFixture({ status }), fixed);

        await screen.findByRole("heading", { name: "We have your times" });
        expect(screen.queryByRole("button", { name: CHANGE })).toBeNull();
        screen.getByRole("button", { name: "Cancel booking" });
      }
    );

    it.each(["invited", "unassigned"] as const)(
      "still takes the times of an %s guest",
      async (status) => {
        renderView(bookingFixture({ status }), fixed);

        await screen.findByRole("button", {
          name: "Sat 09/01, 10:00 to 10:30",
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
      const closed = (allowLateChanges?: boolean) =>
        publicEventFixture({
          allowLateChanges,
          bulkDeadline: new Date("2020-01-20T10:00:00Z"),
          mode,
        });
      const CHOICES_CLOSED =
        "This event has stopped taking choices, so we can't take your times now.";

      it.each([false, undefined])(
        "offers no way to change times unless that is allowed (%s)",
        async (allowLateChanges) => {
          renderView(bookingFixture(), closed(allowLateChanges));

          await screen.findByRole("heading", { name: "We have your times" });
          screen.getByText(
            "The organiser confirms your meeting, and we email you when they do."
          );
          expect(
            screen.queryByRole("button", { name: "Change times" })
          ).toBeNull();
          screen.getByRole("button", { name: "Cancel booking" });
        }
      );

      it("changes a booked guest's times when allowed, asking for slots with their token", async () => {
        renderView(bookingFixture(), closed(true));

        fireEvent.click(
          await screen.findByRole("button", { name: "Change times" })
        );
        fireEvent.click(
          await screen.findByRole("button", {
            name: "Sat 09/01, 10:30 to 11:00",
          })
        );
        fireEvent.click(screen.getByRole("button", { name: "Save times" }));

        await waitFor(() => {
          expect(calls.changeSlots.mock.calls[0]?.[0]).toEqual({
            token: TOKEN,
            teamIds: [SOFTWARE],
            slotStarts: [TEN],
          });
        });
        expect(calls.slots).toHaveBeenCalledWith({
          slug: SLUG,
          teamIds: [SOFTWARE],
          token: TOKEN,
        });
      });

      it("asks for new times when no meeting fitted, if allowed", async () => {
        renderView(bookingFixture({ status: "unassigned" }), closed(true));

        await screen.findByRole("heading", { name: "Choose new times" });
        await waitFor(() => {
          expect(calls.slots).toHaveBeenCalledWith({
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
            bookingFixture({ slotStarts: [], status: "invited", teamIds: [] }),
            closed(allowLateChanges)
          );

          await screen.findByRole("heading", { name: "Choices are closed" });
          screen.getByText(CHOICES_CLOSED);
          screen.getByRole("button", { name: "Cancel booking" });
          expect(
            screen.queryByRole("button", { name: "Save times" })
          ).toBeNull();
          expect(calls.slots).not.toHaveBeenCalled();
        }
      );
    }
  );
});
