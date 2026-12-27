import type { Database } from "@bmc/db";
import { call } from "@orpc/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  createUser,
  everythingIn,
  insertMember,
} from "../helpers/db";
import {
  entry,
  GOOGLE_SHORT_LINK,
  googleForm,
  googleItem,
  options,
  stubGoogle,
} from "../helpers/google-form";
import { setUpBookableEvent } from "../helpers/guest";
import {
  choices,
  FORM_ADDRESS,
  formError,
  microsoftForm,
  microsoftQuestion,
  SHORT_LINK,
} from "../helpers/microsoft-form";

const FORM = microsoftForm(
  [
    microsoftQuestion(
      "Choice",
      "Size",
      { ...choices("S", "M"), ChoiceType: 1 },
      { order: 2, required: true }
    ),
    microsoftQuestion("FileUpload", "Your CV", {}, { order: 1 }),
  ],
  { description: "Welcome" }
);

const GOOGLE_FORM = googleForm(
  [
    googleItem(13, "Your CV", [entry()]),
    googleItem(2, "Size", [entry(options("S", "M"), { required: 1 })]),
  ],
  { description: "Welcome" }
);

const IMPORTED = {
  items: [
    {
      description: "",
      kind: "single_choice",
      label: "Size",
      options: ["S", "M"],
      pattern: "",
      patternMessage: "",
      allowOther: false,
      required: true,
    },
  ],
  message: "Welcome",
  skipped: [{ label: "Your CV", reason: "File uploads aren't supported" }],
  title: "Club sign-up",
};

describe("form.readLink", () => {
  let alice: TestUser;
  let client: Awaited<ReturnType<typeof createTestDbWithClient>>["client"];
  let db: Database;
  let eventId: string;
  let internet: ReturnType<typeof stubGoogle>;

  const read = async (url: string, as: TestUser | null = alice) =>
    await call(
      appRouter.form.readLink,
      { eventId, url },
      { context: contextFor(db, as) }
    );

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    ({ alice, eventId } = await setUpBookableEvent(db));
    internet = stubGoogle(GOOGLE_FORM);
    internet.serveForm(FORM);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("has taken the place of form.readMicrosoft", () => {
    expect(appRouter.form).toHaveProperty("readLink");
    expect(appRouter.form).not.toHaveProperty("readMicrosoft");
  });

  it.each([
    ["Microsoft", SHORT_LINK],
    ["Google", GOOGLE_SHORT_LINK],
  ])(
    "gives an organiser the questions of a %s form, and stores nothing",
    async (_service, link) => {
      const before = await everythingIn(client);

      expect(await read(link)).toEqual(IMPORTED);
      expect(await everythingIn(client)).toEqual(before);
    }
  );

  it("lets a host read a form", async () => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });

    expect(await read(SHORT_LINK, bob)).toMatchObject({
      title: "Club sign-up",
    });
  });

  it("fetches nothing for someone who is not on the event", async () => {
    const bob = await createUser(db, "bob");

    await expect(read(SHORT_LINK, bob)).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "[event] Event not found",
    });
    await expect(read(SHORT_LINK, null)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(internet.fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["Microsoft", SHORT_LINK, 3],
    ["Google", GOOGLE_SHORT_LINK, 2],
  ])(
    "tells %s nothing about the member or the event",
    async (_service, link, count) => {
      await read(link);

      expect(internet.requests).toHaveLength(count);
      for (const { headers, url } of internet.requests) {
        const sent = JSON.stringify([url, ...headers]);
        for (const secret of [alice.id, alice.name, alice.email, eventId]) {
          expect(sent).not.toContain(secret);
        }
      }
    }
  );

  it("takes a link of 1 to 2000 characters, once trimmed", async () => {
    const start = `${SHORT_LINK}?x=`;
    const longest = start.padEnd(2000, "a");
    internet.answer(longest, () => Response.redirect(SHORT_LINK));

    await Promise.all(
      ["", "  ", `${longest}a`].map(async (url) => {
        await expect(read(url)).rejects.toMatchObject({ code: "BAD_REQUEST" });
      })
    );
    expect(internet.fetchMock).not.toHaveBeenCalled();

    expect(await read(`  ${longest}\n`)).toMatchObject({
      title: "Club sign-up",
    });
    expect(internet.urls()[0]).toBe(longest);
  });

  it("passes on why a form can't be read", async () => {
    internet.answer(FORM_ADDRESS, () => formError("5003", 403));

    await expect(read(SHORT_LINK)).rejects.toMatchObject({
      code: "CONFLICT",
      message:
        "[form] This form is closed, so Microsoft won't show its questions. Reopen it, then try again.",
    });
    await expect(read("https://example.com/r/a")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message:
        "[form] Paste the link people use to fill in the form, from Google Forms or Microsoft Forms.",
    });
  });
});
