import { ANSWER_FORMATS } from "@bmc/models/answer-pattern";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicEvent } from "@/components/booking/booking-types";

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
  MECHANICAL,
  publicEventFixture,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { question } from "../../../../components/booking/question-queries";
import {
  emailField,
  fillDetails,
  nextTo,
  renderBooking,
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
