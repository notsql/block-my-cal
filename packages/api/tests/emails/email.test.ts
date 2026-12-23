import { describe, expect, it } from "vitest";

import { composeEmail } from "../../src/emails/email";
import { guestChoicesEmail } from "../../src/emails/guest-choices";
import { guestInvitationEmail } from "../../src/emails/guest-invitation";
import { meetingCancelledEmail } from "../../src/emails/meeting-cancelled";
import { meetingChangedEmail } from "../../src/emails/meeting-changed";
import { meetingConfirmedEmail } from "../../src/emails/meeting-confirmed";
import { meetingScheduledEmail } from "../../src/emails/meeting-scheduled";
import { meetingSentEmail } from "../../src/emails/meeting-sent";
import { memberInvitationEmail } from "../../src/emails/member-invitation";
import { noSlotFoundEmail } from "../../src/emails/no-slot-found";
import { slotReleasedEmail } from "../../src/emails/slot-released";

const LINK_HREF = /href="https:\/\/bmc\.test\/g\/abc"/gu;
const HIDDEN_PREVIEW = /<div[^>]*display:none[^>]*>Alice has invited you/u;

const DETAILS_TABLE = /data-details/gu;

const time = {
  startsAt: new Date("2027-01-11T01:00:00Z"),
  endsAt: new Date("2027-01-11T01:30:00Z"),
  timeZone: "Asia/Singapore",
  roomName: "Room A",
};

const sent = {
  eventName: "Committee interviews",
  link: "https://bmc.test/g/abc",
  time,
};

describe("what an email is made of", () => {
  it.each([
    {
      name: "composeEmail",
      email: composeEmail({ subject: "Hello", paragraphs: ["Hello"] }),
    },
    { name: "guestChoicesEmail", email: guestChoicesEmail(sent) },
    {
      name: "guestInvitationEmail",
      email: guestInvitationEmail({ ...sent, inviterName: "Alice" }),
    },
    { name: "meetingCancelledEmail", email: meetingCancelledEmail(sent) },
    {
      name: "meetingChangedEmail",
      email: meetingChangedEmail({ ...sent, note: "The time has moved." }),
    },
    { name: "meetingConfirmedEmail", email: meetingConfirmedEmail(sent) },
    {
      name: "meetingScheduledEmail",
      email: meetingScheduledEmail({ ...sent, guestNames: ["Ada Lovelace"] }),
    },
    { name: "meetingSentEmail", email: meetingSentEmail(sent) },
    {
      name: "memberInvitationEmail",
      email: memberInvitationEmail({
        ...sent,
        inviterName: "Alice",
        role: "host",
      }),
    },
    { name: "noSlotFoundEmail", email: noSlotFoundEmail(sent) },
    {
      name: "noSlotFoundEmail once choices have closed",
      email: noSlotFoundEmail({ ...sent, link: null }),
    },
    { name: "slotReleasedEmail", email: slotReleasedEmail(sent) },
  ])("$name gives a subject, text and HTML, naming nobody", ({ email }) => {
    expect(email).toStrictEqual({
      subject: expect.any(String),
      text: expect.any(String),
      html: expect.any(String),
    });
  });
});

describe("email layout", () => {
  it("renders a whole HTML document with the notcal header and the subject as its heading", () => {
    const email = meetingSentEmail(sent);

    expect(email.html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(email.html).toContain("notcal");
    expect(email.html).toContain("<h1");
    expect(email.html).toContain("Your meeting for Committee interviews");
  });

  it("renders the link as a button and as a plain URL to paste", () => {
    const email = meetingSentEmail(sent);
    const hrefs = email.html.match(LINK_HREF);

    expect(hrefs?.length).toBe(2);
    expect(email.html).toContain("Accept your meeting");
    expect(email.html).toContain(">https://bmc.test/g/abc<");
  });

  it("sets the meeting out as a date, a time slot, the zone and the room", () => {
    const email = meetingConfirmedEmail(sent);

    expect(email.html).toContain("Monday 11/01/2027");
    expect(email.html).toContain("09:00–09:30");
    expect(email.html).toContain("Asia/Singapore");
    expect(email.html).toContain("Room A");
  });

  it("labels each meeting detail with equal weight", () => {
    const email = meetingConfirmedEmail(sent);

    expect(email.html).toContain(">Date<");
    expect(email.html).toContain(">Time<");
    expect(email.html).toContain(">Where<");
  });

  it("sets a panel's guests in the same details as the meeting", () => {
    const email = meetingScheduledEmail({
      ...sent,
      guestNames: ["Ada Lovelace"],
    });

    expect(email.html.match(DETAILS_TABLE)?.length).toBe(1);
    expect(email.html).toContain(">Guests<");
  });

  it("strikes a cancelled meeting's time through instead of drawing it as a booked slot", () => {
    const email = meetingCancelledEmail(sent);

    expect(email.html).toContain("line-through");
    expect(email.html).not.toContain("background-color:#005ccc");
  });

  it("keeps the whole meeting time on one line of the text part", () => {
    const email = meetingConfirmedEmail(sent);

    expect(email.text).toContain(
      "When: 11/01/2027, 09:00 to 09:30 (Asia/Singapore), in Room A"
    );
  });

  it("leaves the room out when the meeting has none", () => {
    const email = meetingConfirmedEmail({
      ...sent,
      time: { ...time, roomName: null },
    });

    expect(email.html).not.toContain("Room");
    expect(email.text).toContain(
      "When: 11/01/2027, 09:00 to 09:30 (Asia/Singapore)"
    );
  });

  it("lists a panel's guests one per line", () => {
    const email = meetingScheduledEmail({
      ...sent,
      guestNames: ["Ada Lovelace", "Alan Turing"],
    });

    expect(email.html).toContain(">Ada Lovelace<");
    expect(email.html).toContain(">Alan Turing<");
    expect(email.text).toContain("Guests: Ada Lovelace, Alan Turing");
  });

  it("puts the first paragraph in the inbox preview", () => {
    const email = guestInvitationEmail({
      ...sent,
      inviterName: "Alice",
    });

    expect(email.html).toMatch(HIDDEN_PREVIEW);
  });
});
