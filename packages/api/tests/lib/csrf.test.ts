import type { Database } from "@bmc/db";
import { RPCHandler } from "@orpc/server/fetch";
import { beforeEach, describe, expect, it } from "vitest";

import { csrfProtection } from "../../src/lib/csrf";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import { contextFor, createTestDb, createUser } from "../helpers/db";

const handler = new RPCHandler(appRouter, { plugins: [csrfProtection()] });

// A multipart body is what a plain HTML form on another site can send without a preflight.
const formPost = (headers: Record<string, string> = {}): Request => {
  const body = new FormData();
  body.set("data", JSON.stringify({ json: null }));

  return new Request("http://localhost:3000/rpc/event/list", {
    method: "POST",
    body,
    headers,
  });
};

describe("csrfProtection", () => {
  let db: Database;
  let alice: TestUser;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
  });

  it("refuses a signed-in call that lacks the CSRF header", async () => {
    const { response } = await handler.handle(formPost(), {
      prefix: "/rpc",
      context: contextFor(db, alice),
    });

    expect(response?.status).toBe(403);
  });

  it("lets a call with the CSRF header through", async () => {
    const { response } = await handler.handle(
      formPost({ "x-csrf-token": "orpc" }),
      { prefix: "/rpc", context: contextFor(db, alice) }
    );

    expect(response?.status).toBe(200);
  });
});
