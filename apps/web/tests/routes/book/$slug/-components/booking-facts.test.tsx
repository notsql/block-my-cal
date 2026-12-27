import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";
import { BookingContent } from "@/routes/book/$slug/-components/booking-content";

import {
  DATES,
  EVENT_DETAILS,
  factItems,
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
import {
  calls,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  MECHANICAL,
  publicEventFixture,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import {
  follows,
  question,
} from "../../../../components/booking/question-queries";
import { renderWithRouter } from "../../../../render-with-router";
import {
  atStep,
  backTo,
  emailField,
  fillDetails,
  nextTo,
  pickTen,
  press,
  renderBooking,
  TEN,
  type,
  WHEN,
  WHO,
} from "./booking-flow";

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const HOW_TO_PICK =
  "Tap or drag across every time you could make, or tap a date to pick its whole day. The more you pick, the sooner we can find you a meeting.";
const CHECK_EMAIL = "Check your email";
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

  it("sit between the heading and the instructions, each with an icon only seen", async () => {
    await toTimes(publicEventFixture(), ["Software"]);

    const instructions = await screen.findByText(HOW_TO_PICK);
    expect(factTexts(YOUR_MEETING)).toEqual([
      DATES,
      "30 minutes",
      "Online",
      "With Software",
      ZONE,
    ]);
    for (const item of factItems(YOUR_MEETING)) {
      expect(
        item.querySelector("svg")?.closest("[aria-hidden=true]")
      ).toBeTruthy();
    }

    const list = screen.getByRole("list", { name: YOUR_MEETING });
    expect(follows(screen.getByRole("heading", { name: WHEN }), list)).toBe(
      true
    );
    expect(follows(list, instructions)).toBe(true);
  });

  it.each([
    [["Build"], "With Build"],
    [["Build", "Code"], "With Build and Code"],
    [["Build", "Code", "Design"], "With Build, Code and Design"],
  ])("name the teams chosen (%j)", async (teams, text) => {
    await toTimes(publicEventFixture({ teams: THREE_TEAMS }), teams);

    expect(factTexts(YOUR_MEETING)[3]).toBe(text);
  });

  it.each([
    ["only one team", [{ id: MECHANICAL, name: "Mechanical" }]],
    ["no teams", []],
  ])("name no team when the event has %s", async (_case, teams) => {
    await toTimes(publicEventFixture({ teams }));

    expect(factTexts(YOUR_MEETING)).toEqual([
      DATES,
      "30 minutes",
      "Online",
      ZONE,
    ]);
  });

  it.each([
    [
      "a bulk event with a deadline",
      { bulkDeadline: new Date("2099-01-20T10:00:00Z"), mode: "bulk" },
      ["Choices close 20/01/2099 18:00"],
    ],
    ["a bulk event without a deadline", { mode: "bulk" }, []],
    [
      "an event that books at once, with a deadline",
      { bulkDeadline: new Date("2099-01-20T10:00:00Z") },
      ["Choices close 20/01/2099 18:00"],
    ],
    ["an event that books at once, without a deadline", {}, []],
  ] as const)(
    "end with when choices close, if they do (%s)",
    async (_case, overrides, deadline) => {
      await toTimes(publicEventFixture({ ...overrides, teams: [] }));

      expect(factTexts(YOUR_MEETING)).toEqual([
        DATES,
        "30 minutes",
        "Online",
        ZONE,
        ...deadline,
      ]);
    }
  );

  it.each([
    [
      "on the same date",
      "2099-01-20T10:00:00Z",
      "Choices close 20/01/2099 10:00",
      "Choices close 20/01/2099 18:00",
    ],
    [
      "on different dates",
      "2099-01-20T18:00:00Z",
      "Choices close 20/01/2099 18:00",
      "Choices close 21/01/2099 02:00",
    ],
  ])(
    "say when choices close in the zone the times are shown in (%s)",
    async (_case, deadline, inLondon, inSingapore) => {
      calls.slots.mockResolvedValue([TEN]);
      renderWithRouter(
        <BookingContent
          event={publicEventFixture({
            bulkDeadline: new Date(deadline),
            mode: "bulk",
            teams: [],
          })}
          localTimeZone="Europe/London"
        />
      );
      await atStep("Your details");
      fillDetails();
      await nextTo(WHEN);

      expect(factTexts(YOUR_MEETING).slice(-2)).toEqual([
        "Times in United Kingdom Time",
        inLondon,
      ]);

      const zoneSwitch = screen.getByRole("switch", {
        name: "Show times in Singapore Standard Time",
      });
      fireEvent.click(zoneSwitch);
      expect(factTexts(YOUR_MEETING).slice(-2)).toEqual([ZONE, inSingapore]);

      fireEvent.click(zoneSwitch);
      expect(factTexts(YOUR_MEETING).slice(-2)).toEqual([
        "Times in United Kingdom Time",
        inLondon,
      ]);
    }
  );
});

describe("the event details under its name", () => {
  beforeEach(() => {
    resetCalls();
  });

  const expectNameAlone = () => {
    screen.getByRole("heading", {
      level: 1,
      name: "Robotics Society Recruitment",
    });
    expect(queryFacts(EVENT_DETAILS)).toBeNull();
  };

  const expectDetails = () => {
    expect(factTexts(EVENT_DETAILS)).toEqual([
      DATES,
      "30 minutes",
      "Online",
      "Singapore Time",
    ]);
  };

  it("are absent on every step of the form, and show once booked", async () => {
    await renderBooking(publicEventFixture({ form: [aboutYou()] }));
    expectNameAlone();
    fillDetails();

    await nextTo("About you");
    expectNameAlone();
    await backTo("Your details");
    expectNameAlone();

    await nextTo("About you");
    await nextTo(WHO);
    expectNameAlone();
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));
    await nextTo(WHEN);
    expectNameAlone();

    await pickTen();
    press("Book");
    await atStep(CHECK_EMAIL);
    expectDetails();
  });

  it("are absent while the email code is asked for", async () => {
    calls.sendCode.mockResolvedValue(undefined);
    calls.verifyCode.mockResolvedValue({ proof: "proof-1" });
    await renderBooking(publicEventFixture({ teams: [], verifyEmail: true }));
    fillDetails();

    await nextTo(CHECK_EMAIL);
    screen.getByLabelText("Code");
    expectNameAlone();

    type(screen.getByLabelText("Code"), "123456");
    press("Confirm");
    await atStep(WHEN);
    expectNameAlone();
  });

  it.each([
    ["is by invitation", { access: "invite_only" }],
    ["is not taking bookings", { status: "closed" }],
  ] as const)(
    "take the form's place when the event %s",
    async (reason, change) => {
      const { changeEvent } = await renderBooking(publicEventFixture());
      expectNameAlone();

      await changeEvent(publicEventFixture(change));

      await screen.findByText(`This event ${reason}`);
      expectDetails();
    }
  );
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
