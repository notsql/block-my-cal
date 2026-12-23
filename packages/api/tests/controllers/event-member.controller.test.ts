import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { EventMember } from "@bmc/db/schema/event-member";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
  refusing,
  WEB_URL,
} from "../helpers/db";

const ORGANISERS_ONLY = {
  code: "FORBIDDEN",
  message: expect.stringMatching(/Only organisers can do this$/u),
};

// Alice is the host, Olive the organiser and Bob another host.
describe("eventMember controller", () => {
  let db: Database;
  let alice: TestUser;
  let aliceMember: EventMember;
  let olive: TestUser;
  let oliveMember: EventMember;
  let bob: TestUser;
  let bobMember: EventMember;
  let eventId: string;

  const addMember = async (
    name: string,
    role: "host" | "organiser",
    status: "active" | "invited" | "removed"
  ): Promise<EventMember> =>
    await insertMember(db, {
      eventId,
      user: await createUser(db, name),
      role,
      status,
    });

  const allMembers = async () =>
    await db.query.eventMember.findMany({ orderBy: { id: "asc" } });

  const findMember = async (id: string) =>
    await db.query.eventMember.findFirst({ where: { id } });

  const invite = async (
    caller: TestUser,
    email: string,
    role: "host" | "organiser"
  ) =>
    await call(
      appRouter.eventMember.invite,
      { eventId, email, role },
      { context: contextFor(db, caller) }
    );

  const setRole = async (
    caller: TestUser,
    memberId: string,
    role: "host" | "organiser"
  ) =>
    await call(
      appRouter.eventMember.setRole,
      { eventId, memberId, role },
      { context: contextFor(db, caller) }
    );

  const remove = async (caller: TestUser, memberId: string) =>
    await call(
      appRouter.eventMember.remove,
      { eventId, memberId },
      { context: contextFor(db, caller) }
    );

  // Runs a call that must be refused, and checks that it changed no member and queued no job.
  const expectForbidden = async (attempt: () => Promise<unknown>) => {
    const before = await allMembers();

    await expect(attempt()).rejects.toMatchObject(ORGANISERS_ONLY);

    expect(await allMembers()).toEqual(before);
    expect(await db.query.job.findMany()).toEqual([]);
  };

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    olive = await createUser(db, "olive");
    bob = await createUser(db, "bob");
    eventId = (await insertEvent(db)).id;
    aliceMember = await insertMember(db, {
      eventId,
      user: alice,
      role: "host",
      status: "active",
    });
    oliveMember = await insertMember(db, {
      eventId,
      user: olive,
      role: "organiser",
      status: "active",
    });
    bobMember = await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });
  });

  describe("invite", () => {
    it("lets a host invite a host, linking to the web app", async () => {
      const invited = await invite(alice, " Carol@Example.com ", "host");

      const [sent] = await db.query.job.findMany();

      expect(invited).toMatchObject({
        email: "carol@example.com",
        role: "host",
        status: "invited",
      });
      expect(JSON.stringify(sent?.payload)).toContain(`${WEB_URL}/invite/`);
    });

    it.each(["organiser", "host"] as const)(
      "lets an organiser invite someone as %s, linking to the web app",
      async (role) => {
        const invited = await invite(olive, "carol@example.com", role);

        const [sent] = await db.query.job.findMany();

        expect(invited).toMatchObject({
          email: "carol@example.com",
          role,
          status: "invited",
        });
        expect(JSON.stringify(sent?.payload)).toContain(`${WEB_URL}/invite/`);
      }
    );

    it("forbids a host to invite an organiser", async () => {
      await expectForbidden(
        async () => await invite(alice, "carol@example.com", "organiser")
      );
    });

    it("forbids a host to invite a removed member back as an organiser", async () => {
      const carol = await addMember("carol", "organiser", "removed");

      await expectForbidden(
        async () => await invite(alice, carol.email, "organiser")
      );
    });

    it.each([
      ["something that is not an email address", { email: "not-an-email" }],
      ["an unknown role", { role: "owner" }],
      ["a missing role", { role: undefined }],
    ])("rejects %s", async (_name, wrong) => {
      const input = {
        eventId,
        email: "carol@example.com",
        role: "host",
        ...wrong,
      };

      await expect(
        call(appRouter.eventMember.invite, input as never, {
          context: contextFor(db, alice),
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("is limited by the inviting user", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.eventMember.invite,
          { eventId, email: "carol@example.com", role: "host" },
          {
            context: contextFor(db, alice, {
              inviteLimits: { byUser: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([alice.id]);
      expect(await db.query.job.findMany()).toEqual([]);
    });

    it("is limited when an organiser invites an organiser", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.eventMember.invite,
          { eventId, email: "carol@example.com", role: "organiser" },
          {
            context: contextFor(db, olive, {
              inviteLimits: { byUser: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([olive.id]);
    });

    it("does not count a host's refused organiser invite against their limit", async () => {
      const keys: string[] = [];

      await expectForbidden(
        async () =>
          await call(
            appRouter.eventMember.invite,
            { eventId, email: "carol@example.com", role: "organiser" },
            {
              context: contextFor(db, alice, {
                inviteLimits: { byUser: refusing(keys) },
              }),
            }
          )
      );
      expect(keys).toEqual([]);
    });
  });

  describe("resendInvite", () => {
    it("is limited by the inviting user", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.eventMember.resendInvite,
          { eventId, memberId: newId("mbr") },
          {
            context: contextFor(db, alice, {
              inviteLimits: { byUser: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([alice.id]);
    });

    it("lets a host resend an organiser's invitation", async () => {
      const carol = await addMember("carol", "organiser", "invited");

      await call(
        appRouter.eventMember.resendInvite,
        { eventId, memberId: carol.id },
        { context: contextFor(db, alice) }
      );

      expect(await db.query.job.findMany()).toHaveLength(1);
    });
  });

  describe("setTeams", () => {
    it("lets a host set an organiser's teams", async () => {
      const changed = await call(
        appRouter.eventMember.setTeams,
        { eventId, memberId: oliveMember.id, teamIds: [], allTeams: true },
        { context: contextFor(db, alice) }
      );

      expect(changed).toMatchObject({ id: oliveMember.id, allTeams: true });
    });
  });

  describe("setRole", () => {
    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.eventMember.setRole,
          { eventId, memberId: newId("team"), role: "host" },
          { context: contextFor(db, olive) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("forbids a host to make themselves an organiser", async () => {
      await expectForbidden(
        async () => await setRole(alice, aliceMember.id, "organiser")
      );
    });

    it("forbids a host to set their own role to host", async () => {
      await expectForbidden(
        async () => await setRole(alice, aliceMember.id, "host")
      );
    });

    it("forbids a host to make another host an organiser", async () => {
      await expectForbidden(
        async () => await setRole(alice, bobMember.id, "organiser")
      );
    });

    it("forbids a host to demote an organiser while another is active", async () => {
      await addMember("carol", "organiser", "active");

      await expectForbidden(
        async () => await setRole(alice, oliveMember.id, "host")
      );
    });

    it("forbids a host to demote the last organiser", async () => {
      await expectForbidden(
        async () => await setRole(alice, oliveMember.id, "host")
      );
    });

    it("forbids a host before looking up the member", async () => {
      await expectForbidden(
        async () => await setRole(alice, newId("mbr"), "host")
      );
    });

    it("lets an organiser promote a host and demote them again", async () => {
      const promoted = await setRole(olive, bobMember.id, "organiser");
      const demoted = await setRole(olive, bobMember.id, "host");

      expect(promoted).toMatchObject({ id: bobMember.id, role: "organiser" });
      expect(demoted).toMatchObject({ id: bobMember.id, role: "host" });
    });

    it("refuses to let the last organiser become a host", async () => {
      await expect(
        setRole(olive, oliveMember.id, "host")
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await findMember(oliveMember.id)).toEqual(oliveMember);
    });
  });

  describe("remove", () => {
    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.eventMember.remove,
          { eventId, memberId: newId("team") },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("forbids a host to remove an organiser while another is active", async () => {
      await addMember("carol", "organiser", "active");

      await expectForbidden(async () => await remove(alice, oliveMember.id));
    });

    it("forbids a host to remove the last organiser", async () => {
      await expectForbidden(async () => await remove(alice, oliveMember.id));
    });

    it("forbids a host to remove an invited organiser", async () => {
      const carol = await addMember("carol", "organiser", "invited");

      await expectForbidden(async () => await remove(alice, carol.id));
    });

    it.each(["active", "invited"] as const)(
      "lets a host remove another host who is %s",
      async (status) => {
        const carol = await addMember("carol", "host", status);

        await remove(alice, carol.id);

        expect(await findMember(carol.id)).toMatchObject({ status: "removed" });
      }
    );

    it("lets a host leave", async () => {
      await remove(alice, aliceMember.id);

      expect(await findMember(aliceMember.id)).toMatchObject({
        status: "removed",
      });
    });

    it("hides an unknown member from a host", async () => {
      await expect(remove(alice, newId("mbr"))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it.each(["host", "organiser"] as const)(
      "lets an organiser remove another %s",
      async (role) => {
        const carol = await addMember("carol", role, "active");

        await remove(olive, carol.id);

        expect(await findMember(carol.id)).toMatchObject({ status: "removed" });
      }
    );

    it("refuses to let the last organiser leave", async () => {
      await expect(remove(olive, oliveMember.id)).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(await findMember(oliveMember.id)).toEqual(oliveMember);
    });
  });

  describe("a host who is an organiser of another event", () => {
    beforeEach(async () => {
      const other = await insertEvent(db);
      await insertMember(db, {
        eventId: other.id,
        user: alice,
        role: "organiser",
        status: "active",
      });
    });

    it("cannot make themselves an organiser of this one", async () => {
      await expectForbidden(
        async () => await setRole(alice, aliceMember.id, "organiser")
      );
    });

    it("cannot invite an organiser to this one", async () => {
      await expectForbidden(
        async () => await invite(alice, "carol@example.com", "organiser")
      );
    });

    it("cannot remove an organiser of this one", async () => {
      await addMember("carol", "organiser", "active");

      await expectForbidden(async () => await remove(alice, oliveMember.id));
    });
  });

  // Both are organisers when they ask, and Olive's change is made first.
  describe("an organiser whose place changes as they act", () => {
    let carol: TestUser;
    let carolMember: EventMember;

    const ACTIONS = [
      {
        name: "invite an organiser",
        act: () => invite(carol, "dave@example.com", "organiser"),
      },
      {
        name: "make a host an organiser",
        act: () => setRole(carol, bobMember.id, "organiser"),
      },
      {
        name: "remove an organiser",
        act: () => remove(carol, oliveMember.id),
      },
    ];

    beforeEach(async () => {
      carol = await createUser(db, "carol");
      carolMember = await insertMember(db, {
        eventId,
        user: carol,
        role: "organiser",
        status: "active",
      });
    });

    // Only Carol's own row changed, and nothing was emailed.
    const expectOnlyCarolChanged = async (changed: Partial<EventMember>) => {
      expect(await allMembers()).toEqual([
        aliceMember,
        oliveMember,
        bobMember,
        { ...carolMember, ...changed, updatedAt: expect.any(Date) },
      ]);
      expect(await db.query.job.findMany()).toEqual([]);
    };

    it.each(ACTIONS)("cannot $name once demoted", async ({ act }) => {
      const [demotion, attempt] = await Promise.allSettled([
        setRole(olive, carolMember.id, "host"),
        act(),
      ]);

      expect(demotion.status).toBe("fulfilled");
      expect(attempt).toMatchObject({
        status: "rejected",
        reason: ORGANISERS_ONLY,
      });
      await expectOnlyCarolChanged({ role: "host" });
    });

    it.each(ACTIONS)("cannot $name once removed", async ({ act }) => {
      const [removal, attempt] = await Promise.allSettled([
        remove(olive, carolMember.id),
        act(),
      ]);

      expect(removal.status).toBe("fulfilled");
      expect(attempt).toMatchObject({
        status: "rejected",
        reason: { code: "NOT_FOUND", message: "[event] Event not found" },
      });
      await expectOnlyCarolChanged({ status: "removed" });
    });
  });

  describe("acceptInvite", () => {
    it("needs a signed-in user", async () => {
      await expect(
        call(
          appRouter.eventMember.acceptInvite,
          { token: "x".repeat(43) },
          { context: contextFor(db, null) }
        )
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    });
  });

  describe("list", () => {
    it("shows a host every member", async () => {
      const members = await call(
        appRouter.eventMember.list,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(members.map(({ email }) => email).sort()).toEqual([
        alice.email,
        bob.email,
        olive.email,
      ]);
    });

    it("hides the event from someone who is not a member", async () => {
      const dave = await createUser(db, "dave");

      await expect(
        call(
          appRouter.eventMember.list,
          { eventId },
          { context: contextFor(db, dave) }
        )
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
