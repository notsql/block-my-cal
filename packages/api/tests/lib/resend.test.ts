import { afterEach, describe, expect, it, vi } from "vitest";

import type { Email } from "../../src/emails/email";
import { createResendSender } from "../../src/lib/resend";

const EMAIL: Email = {
  to: "guest@example.com",
  replyTo: "organiser@example.com",
  subject: "Your interview",
  text: "Hello",
  html: "<p>Hello</p>",
};

const send = createResendSender({
  apiKey: "re_test",
  from: "Block My Cal <noreply@bmc.test>",
});

describe("createResendSender", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the email to Resend with the job ID as its idempotency key", async () => {
    const fetchMock = vi.fn(
      async () => await Promise.resolve(Response.json({ id: "email_1" }))
    );
    vi.stubGlobal("fetch", fetchMock);

    await send(EMAIL, "job_1");

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer re_test"
    );
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("job_1");
    expect(JSON.parse(String(init.body))).toEqual({
      from: "Block My Cal <noreply@bmc.test>",
      to: "guest@example.com",
      reply_to: "organiser@example.com",
      subject: "Your interview",
      text: "Hello",
      html: "<p>Hello</p>",
    });
  });

  it("throws with Resend's reason when it refuses the email", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          await Promise.resolve(
            Response.json(
              {
                name: "validation_error",
                message: "Invalid `to` field",
                statusCode: 422,
              },
              { status: 422 }
            )
          )
      )
    );

    await expect(send(EMAIL, "job_1")).rejects.toThrow(
      "[resend] 422: Invalid `to` field"
    );
  });
});
