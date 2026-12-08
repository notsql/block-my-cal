import { describe, expect, it } from "vitest";

import { memberInvitationEmail } from "../../src/emails/member-invitation";

const invitation = {
  to: "host@example.com",
  replyTo: "organiser@example.com",
  inviterName: "Alice",
  eventName: "Committee interviews",
  role: "host",
  link: "https://bmc.test/invite/abc",
} as const;

describe("memberInvitationEmail", () => {
  it("addresses the invitee with the inviter as Reply-To", () => {
    const email = memberInvitationEmail(invitation);

    expect(email.to).toBe("host@example.com");
    expect(email.replyTo).toBe("organiser@example.com");
    expect(email.subject).toBe(
      "You're invited to help run Committee interviews"
    );
  });

  it("carries the link and the role in both text and HTML", () => {
    const email = memberInvitationEmail(invitation);

    expect(email.text).toContain("https://bmc.test/invite/abc");
    expect(email.text).toContain("as a host");
    expect(email.html).toContain('href="https://bmc.test/invite/abc"');
    expect(email.html).toContain("as a host");
  });

  it("names an organiser role", () => {
    const email = memberInvitationEmail({ ...invitation, role: "organiser" });

    expect(email.text).toContain("as an organiser");
  });

  it("escapes names in the HTML", () => {
    const email = memberInvitationEmail({
      ...invitation,
      inviterName: "<b>Mallory</b>",
      eventName: "Tom & Jerry",
    });

    expect(email.html).toContain("&lt;b&gt;Mallory&lt;/b&gt;");
    expect(email.html).toContain("Tom &amp; Jerry");
    expect(email.html).not.toContain("<b>Mallory</b>");
  });
});
