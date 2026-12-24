import { describe, expect, it } from "vitest";

import { signInCodeEmail } from "../../src/emails/sign-in-code";

const CAN_IGNORE = /ignore this email/iu;

describe("signInCodeEmail", () => {
  it.each([
    {
      purpose: "sign-in",
      subject: "123456 is your notcal sign-in code",
    },
    {
      purpose: "verify",
      subject: "123456 is your notcal verification code",
    },
  ] as const)(
    "puts the code in the subject and body to $purpose",
    ({ purpose, subject }) => {
      const email = signInCodeEmail({ code: "123456", purpose });

      expect(email.subject).toBe(subject);

      for (const body of [email.text, email.html]) {
        expect(body).toContain("123456");
        expect(body).toContain("10 minutes");
        expect(body).toMatch(CAN_IGNORE);
      }
    }
  );

  it("keeps the leading zeros of a code", () => {
    const email = signInCodeEmail({ code: "000042", purpose: "sign-in" });

    expect(email.subject).toBe("000042 is your notcal sign-in code");
    expect(email.text).toContain("000042");
  });
});
