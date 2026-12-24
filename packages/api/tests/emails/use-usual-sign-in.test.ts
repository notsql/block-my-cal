import { describe, expect, it } from "vitest";

import { useUsualSignInEmail } from "../../src/emails/use-usual-sign-in";

const CAN_IGNORE = /ignore this email/iu;
const PASSWORD = /password/iu;
const LINK = "https://bmc.test/login";

describe("useUsualSignInEmail", () => {
  it("says to sign in with Google or Microsoft, not a password, then verify the address on the account page", () => {
    const email = useUsualSignInEmail({ link: LINK });

    expect(email.subject).toBe("How to sign in to notcal");

    for (const body of [email.text, email.html]) {
      expect(body).toContain("Google");
      expect(body).toContain("Microsoft");
      expect(body).not.toMatch(PASSWORD);
      expect(body).toContain("account page");
      expect(body).toMatch(CAN_IGNORE);
    }
  });

  it("links to the sign-in page", () => {
    const email = useUsualSignInEmail({ link: LINK });

    expect(email.text).toContain(`Sign in: ${LINK}`);
    expect(email.html).toContain(`href="${LINK}"`);
  });
});
