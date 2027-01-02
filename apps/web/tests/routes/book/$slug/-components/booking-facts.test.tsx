import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import { BookingContent } from "@/routes/book/$slug/-components/booking-content";

import {
  EVENT_DETAILS,
  factTexts,
  queryFacts,
  YOUR_MEETING,
} from "../../../../components/booking/fact-queries";
import {
  aboutYou,
  motivation,
  STUDENT_PATTERN,
  studentNumber,
} from "../../../../components/booking/form-fixture";
import { resetCalls } from "../../../../components/booking/guest-orpc-mock";
import {
  getMessage,
  visibleText,
} from "../../../../components/booking/message-queries";
import {
  MECHANICAL,
  publicEventFixture,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import {
  follows,
  question,
} from "../../../../components/booking/question-queries";
import { drag } from "../../../../drag";
import { renderWithRouter } from "../../../../render-with-router";
import {
  emailField,
  fillDetails,
  nextTo,
  renderBooking,
  toReview,
  WHEN,
  WHO,
} from "./booking-flow";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const { guest } = vi.hoisted(() => ({ guest: { zone: "Asia/Singapore" } }));

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => guest.zone,
}));

const ZONE = "Times in Singapore Standard Time";
const THREE_TEAMS = [
  { id: MECHANICAL, name: "Build" },
  { id: SOFTWARE, name: "Code" },
  { id: "team_01jh0000000000000000000003", name: "Design" },
];

const toTimes = async (event: PublicEvent, teams: string[] = []) => {
  await renderBooking(event);
  fillDetails();

  if (teams.length > 0) {
    await nextTo(WHO);

    for (const name of teams) {
      fireEvent.click(screen.getByRole("checkbox", { name }));
    }
  }

  await nextTo(WHEN);
};

describe("the facts beside the times", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("are only who they chose and the zone of the times", async () => {
    await toTimes(
      publicEventFixture({
        bulkDeadline: new Date("2099-01-20T10:00:00Z"),
        teams: THREE_TEAMS,
      }),
      ["Build", "Code"]
    );

    expect(factTexts(YOUR_MEETING)).toEqual(["With Build and Code", ZONE]);
    expect(queryFacts(EVENT_DETAILS)).toBeNull();
  });

  it("name no team when there is no choice of teams", async () => {
    await toTimes(
      publicEventFixture({ teams: [{ id: MECHANICAL, name: "Mechanical" }] })
    );

    expect(factTexts(YOUR_MEETING)).toEqual([ZONE]);
  });
});

// The one sentence that says when, where and for how long.
const interviewSentence = (): string =>
  [...document.querySelectorAll("*")]
    .map(visibleText)
    .findLast(
      (text) =>
        text.startsWith("Interviews are held") && text.includes("and last ")
    ) ?? "";

describe("the interviews, in words, on the times step", () => {
  beforeEach(() => {
    resetCalls();
    guest.zone = "Asia/Singapore";
  });

  it.each<[string, Partial<PublicEvent>]>([
    [
      "Interviews are held between 12/01/2027 and 20/01/2027. Online, and last 30 minutes.",
      {},
    ],
    [
      "Interviews are held between 12/01/2027 and 20/01/2027, between 09:00 and 17:00 each day. In person, and last 1 hour.",
      {
        endTime: "17:00",
        format: "in_person",
        slotMinutes: 60,
        startTime: "09:00",
      },
    ],
    [
      "Interviews are held on 12/01/2027, between 09:00 and 17:00. Online or in person, and last 1 hour 30 minutes.",
      {
        endsOn: "2027-01-12",
        endTime: "17:00",
        format: "hybrid",
        slotMinutes: 90,
        startTime: "09:00",
      },
    ],
    [
      "Interviews are held on 12/01/2027. Online, and last 30 minutes.",
      { endsOn: "2027-01-12" },
    ],
    [
      "Interviews are held from 12/01/2027. Online, and last 30 minutes.",
      { endsOn: null },
    ],
    [
      "Interviews are held from 12/01/2027, between 09:00 and 17:00 each day. Online, and last 30 minutes.",
      { endsOn: null, endTime: "17:00", startTime: "09:00" },
    ],
    [
      "Interviews are held between 12/01/2027 and 20/01/2027, from 09:00 each day. Online, and last 30 minutes.",
      { startTime: "09:00" },
    ],
    [
      "Interviews are held between 12/01/2027 and 20/01/2027, until 17:00 each day. Online, and last 30 minutes.",
      { endTime: "17:00" },
    ],
  ])("%s", async (sentence, overrides) => {
    await toTimes(
      publicEventFixture({
        endsOn: "2027-01-20",
        startsOn: "2027-01-12",
        teams: [],
        ...overrides,
      })
    );

    expect(interviewSentence()).toBe(sentence);
  });

  it("names the event's zone, whose times it gives, to a guest in another", async () => {
    guest.zone = "Europe/London";

    await toTimes(
      publicEventFixture({ endsOn: null, endTime: "17:00", teams: [] })
    );

    expect(interviewSentence()).toContain(
      "from 09/01/2027, until 17:00 each day (Singapore Standard Time)."
    );
  });
});

describe("when bookings close", () => {
  beforeEach(() => {
    resetCalls();
    guest.zone = "Europe/London";
  });

  afterEach(() => {
    guest.zone = "Asia/Singapore";
  });

  it("is under the event's name on every step, in the event's zone", async () => {
    const closes = "Closes 20/01/2099, 18:00 (Singapore Standard Time)";
    await renderBooking(
      publicEventFixture({
        bulkDeadline: new Date("2099-01-20T10:00:00Z"),
        teams: [],
      })
    );

    expect(
      follows(screen.getByRole("heading", { level: 1 }), getMessage(closes))
    ).toBe(true);

    fillDetails();
    await nextTo(WHEN);
    getMessage(closes);
    drag(
      await screen.findByRole("button", { name: "Sat 09/01, 02:00 to 02:15" }),
      screen.getByRole("button", { name: "Sat 09/01, 02:15 to 02:30" })
    );
    await toReview();
    getMessage(closes);
  });

  it("is still there once it has passed", async () => {
    renderWithRouter(
      <BookingContent
        event={publicEventFixture({
          bulkDeadline: new Date("2020-01-20T10:00:00Z"),
        })}
        localTimeZone={guest.zone}
      />
    );

    await screen.findByText("This event is not taking bookings");
    getMessage("Closed 20/01/2020, 18:00 (Singapore Standard Time)");
  });
});

describe("example answers", () => {
  beforeEach(() => {
    resetCalls();
  });

  it("are in the email field, not the name field", async () => {
    await renderBooking(publicEventFixture());

    expect(emailField()).toHaveProperty("placeholder", "name@example.com");
    expect(screen.getByLabelText("Name")).toHaveProperty("placeholder", "");
  });

  it("are in the questions with a format, on the details and in a section", async () => {
    await renderBooking(
      publicEventFixture({
        form: [
          studentNumber({ pattern: STUDENT_PATTERN }),
          aboutYou(),
          studentNumber({
            id: "itm_website",
            label: "Website",
            pattern: ANSWER_FORMATS.find(({ label }) => label === "Link")
              ?.pattern,
          }),
          motivation(),
        ],
      })
    );
    expect(question("textbox", "Student number")).toHaveProperty(
      "placeholder",
      "Like A0000000A"
    );
    fillDetails();

    await nextTo("About you");
    expect(question("textbox", "Website")).toHaveProperty(
      "placeholder",
      "https://example.com"
    );
    expect(question("textbox", "Why robotics?")).toHaveProperty(
      "placeholder",
      ""
    );
  });
});
