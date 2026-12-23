import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { EventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import type { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { hashToken } from "../../src/lib/token";
import {
  acceptInvite,
  activateMember,
  findOrganiserId,
  inviteMember,
  listMembers,
  removeMember,
  resendInvite,
  setMemberRole,
  setMemberTeams,
} from "../../src/services/event-member.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDbWithClient,
  createUser,
  insertEvent,
  insertMember,
  insertTeam,
  WEB_URL,
} from "../helpers/db";
import { changeMemberAsLockIsTaken } from "../helpers/event-lock";
import { emailRecipients, emailsSent } from "../helpers/guest";

const INVITE_LINK = /\/invite\/(?<token>[A-Za-z0-9_-]{43})/u;

const ORGANISERS_ONLY = /Only organisers can do this$/u;

const tokenFromJob = (payload: unknown): string => {
  const text = JSON.stringify(payload);
  const match = INVITE_LINK.exec(text);

  const token = match?.groups?.token;

  if (!token) {
    throw new Error("No invitation link in the job payload");
  }

  return token;
};

describe("event member service", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let aliceId: string;
  let bob: TestUser;
  let eventId: string;

  const inviteBob = async (role: "host" | "organiser" = "host") =>
    await inviteMember(db, {
      callerId: aliceId,
      eventId,
      email: bob.email,
      role,
      inviter: { name: alice.name },
      webUrl: WEB_URL,
    });

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
    eventId = (await insertEvent(db, { name: "Committee interviews" })).id;
    aliceId = (
      await insertMember(db, {
        eventId,
        user: alice,
        role: "organiser",
        status: "active",
      })
    ).id;
  });

  describe("inviteMember", () => {
    it("adds an invited member with no user yet", async () => {
      const invited = await inviteBob();

      expect(invited).toMatchObject({
        eventId,
        email: bob.email,
        role: "host",
        status: "invited",
        userId: null,
        allTeams: false,
        teamIds: [],
      });
    });

    it("stores the email in lower case", async () => {
      const invited = await inviteMember(db, {
        callerId: aliceId,
        eventId,
        email: "Carol@Example.com",
        role: "host",
        inviter: { name: alice.name },
        webUrl: WEB_URL,
      });

      expect(invited.email).toBe("carol@example.com");
    });

    it("writes one invitation email job with a working link", async () => {
      const invited = await inviteBob();

      const jobs = await db.query.job.findMany();

      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toMatchObject({ kind: "email.send", status: "pending" });
      expect(jobs[0]?.payload).toEqual({
        memberId: invited.id,
        replyToId: aliceId,
        subject: "You're invited to help run Committee interviews",
        text: expect.stringContaining("alice has invited you"),
        html: expect.any(String),
      });
      expect(await emailsSent(db)).toMatchObject([
        { to: bob.email, replyTo: alice.email },
      ]);

      const token = tokenFromJob(jobs[0]?.payload);
      const row = await db.query.eventMember.findFirst({
        where: { id: invited.id },
      });

      expect(row?.inviteTokenHash).toBe(await hashToken(token));
    });

    it.each(["invited", "active"] as const)(
      "refuses someone who is already %s",
      async (status) => {
        await insertMember(db, { eventId, user: bob, role: "host", status });

        await expect(inviteBob()).rejects.toMatchObject({
          code: "CONFLICT",
          message: "[eventMember] This person is already on the event",
        });
      }
    );

    it("invites a removed member again on the same row", async () => {
      const removed = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "removed",
      });

      const invited = await inviteBob("organiser");

      expect(invited).toMatchObject({
        id: removed.id,
        role: "organiser",
        status: "invited",
        userId: null,
      });
    });
  });

  describe("resendInvite", () => {
    it("replaces the token, so the old link stops working", async () => {
      const invited = await inviteBob();
      const [first] = await db.query.job.findMany();
      const oldToken = tokenFromJob(first?.payload);

      await resendInvite(db, {
        callerId: aliceId,
        eventId,
        memberId: invited.id,
        inviter: { name: alice.name },
        webUrl: WEB_URL,
      });

      const jobs = await db.query.job.findMany();

      expect(jobs).toHaveLength(2);
      await expect(
        acceptInvite(db, { token: oldToken, user: bob })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("emails the invited member, with replies to whoever sent it again", async () => {
      const invited = await inviteBob();
      const carol = await createUser(db, "carol");
      const carolMember = await insertMember(db, {
        eventId,
        user: carol,
        role: "host",
        status: "active",
      });

      await resendInvite(db, {
        callerId: carolMember.id,
        eventId,
        memberId: invited.id,
        inviter: { name: carol.name },
        webUrl: WEB_URL,
      });

      expect((await emailRecipients(db)).at(-1)).toEqual({
        memberId: invited.id,
        replyToId: carolMember.id,
      });
      expect((await emailsSent(db)).at(-1)).toMatchObject({
        to: bob.email,
        replyTo: carol.email,
        text: expect.stringContaining("carol has invited you"),
      });
    });

    it("refuses a member who is not invited", async () => {
      const active = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });

      await expect(
        resendInvite(db, {
          callerId: aliceId,
          eventId,
          memberId: active.id,
          inviter: { name: alice.name },
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("hides a member of another event", async () => {
      const other = await insertEvent(db);
      const elsewhere = await insertMember(db, {
        eventId: other.id,
        user: bob,
        role: "host",
        status: "invited",
      });

      await expect(
        resendInvite(db, {
          callerId: aliceId,
          eventId,
          memberId: elsewhere.id,
          inviter: { name: alice.name },
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[eventMember] Member not found",
      });
    });
  });

  describe("acceptInvite", () => {
    it("links the user and makes them active", async () => {
      const invited = await inviteBob();
      const [sent] = await db.query.job.findMany();

      const accepted = await acceptInvite(db, {
        token: tokenFromJob(sent?.payload),
        user: bob,
      });

      const row = await db.query.eventMember.findFirst({
        where: { id: invited.id },
      });

      expect(accepted).toEqual({ eventId });
      expect(row).toMatchObject({
        userId: bob.id,
        status: "active",
        inviteTokenHash: null,
      });
    });

    it("matches the email whatever its case", async () => {
      await inviteMember(db, {
        callerId: aliceId,
        eventId,
        email: "BOB@example.com",
        role: "host",
        inviter: { name: alice.name },
        webUrl: WEB_URL,
      });
      const [sent] = await db.query.job.findMany();

      const accepted = await acceptInvite(db, {
        token: tokenFromJob(sent?.payload),
        user: { ...bob, email: "Bob@Example.com" },
      });

      expect(accepted).toEqual({ eventId });
    });

    it("forbids a user whose email does not match", async () => {
      await inviteBob();
      const [sent] = await db.query.job.findMany();
      const carol = await createUser(db, "carol");

      await expect(
        acceptInvite(db, { token: tokenFromJob(sent?.payload), user: carol })
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "[eventMember] This invitation is for another email address",
      });
    });

    it("refuses a token that was already used", async () => {
      await inviteBob();
      const [sent] = await db.query.job.findMany();
      const token = tokenFromJob(sent?.payload);
      await acceptInvite(db, { token, user: bob });

      await expect(
        acceptInvite(db, { token, user: bob })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[eventMember] Invitation not found",
      });
    });
  });

  describe("activateMember", () => {
    it("activates the invited member the token belongs to", async () => {
      const invited = await inviteBob();
      const [sent] = await db.query.job.findMany();

      const activated = await activateMember(db, {
        tokenHash: await hashToken(tokenFromJob(sent?.payload)),
        email: bob.email,
        userId: bob.id,
      });

      const row = await db.query.eventMember.findFirst({
        where: { id: invited.id },
      });

      expect(activated).toEqual({ eventId });
      expect(row).toMatchObject({ userId: bob.id, status: "active" });
    });

    it("leaves a member removed after their invitation was looked up", async () => {
      const invited = await inviteBob();
      const [sent] = await db.query.job.findMany();
      const tokenHash = await hashToken(tokenFromJob(sent?.payload));
      await db
        .update(eventMember)
        .set({ status: "removed" })
        .where(eq(eventMember.id, invited.id));

      const activated = await activateMember(db, {
        tokenHash,
        email: bob.email,
        userId: bob.id,
      });

      const row = await db.query.eventMember.findFirst({
        where: { id: invited.id },
      });

      expect(activated).toBeUndefined();
      expect(row).toMatchObject({ userId: null, status: "removed" });
    });
  });

  describe("setMemberTeams", () => {
    it("replaces the member's teams", async () => {
      const member = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });
      const tech = await insertTeam(db, eventId, "Tech");
      const design = await insertTeam(db, eventId, "Design");
      await setMemberTeams(db, {
        eventId,
        memberId: member.id,
        teamIds: [tech.id],
        allTeams: false,
      });

      const updated = await setMemberTeams(db, {
        eventId,
        memberId: member.id,
        teamIds: [design.id, design.id],
        allTeams: true,
      });

      expect(updated).toMatchObject({ allTeams: true, teamIds: [design.id] });
      expect(await db.query.memberTeam.findMany()).toHaveLength(1);
    });

    it("refuses a team from another event", async () => {
      const member = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });
      const other = await insertEvent(db);
      const foreign = await insertTeam(db, other.id, "Elsewhere");

      await expect(
        setMemberTeams(db, {
          eventId,
          memberId: member.id,
          teamIds: [foreign.id],
          allTeams: false,
        })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[eventMember] Team not found",
      });
      expect(await db.query.memberTeam.findMany()).toEqual([]);
    });

    it("hides a removed member", async () => {
      const removed = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "removed",
      });

      await expect(
        setMemberTeams(db, {
          eventId,
          memberId: removed.id,
          teamIds: [],
          allTeams: true,
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("setMemberRole", () => {
    it("makes a host an organiser", async () => {
      const invited = await inviteBob();

      const changed = await setMemberRole(db, {
        callerId: aliceId,
        eventId,
        memberId: invited.id,
        role: "organiser",
      });

      expect(changed).toMatchObject({ id: invited.id, role: "organiser" });
    });

    it("makes an organiser a host while another organiser is active", async () => {
      const second = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });

      await setMemberRole(db, {
        callerId: aliceId,
        eventId,
        memberId: second.id,
        role: "host",
      });

      const row = await db.query.eventMember.findFirst({
        where: { id: second.id },
      });

      expect(row?.role).toBe("host");
    });

    it("refuses to make the last active organiser a host", async () => {
      const [organiser] = await listMembers(db, eventId);

      await expect(
        setMemberRole(db, {
          callerId: aliceId,
          eventId,
          memberId: organiser?.id ?? "",
          role: "host",
        })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[eventMember] An event needs at least one organiser",
      });
    });

    it("hides an unknown member", async () => {
      await expect(
        setMemberRole(db, {
          callerId: aliceId,
          eventId,
          memberId: newId("mbr"),
          role: "host",
        })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[eventMember] Member not found",
      });
    });
  });

  describe("removeMember", () => {
    it("marks the member removed and drops their teams and token", async () => {
      const invited = await inviteBob();
      const tech = await insertTeam(db, eventId, "Tech");
      await setMemberTeams(db, {
        eventId,
        memberId: invited.id,
        teamIds: [tech.id],
        allTeams: false,
      });

      await removeMember(db, {
        callerId: aliceId,
        eventId,
        memberId: invited.id,
      });

      const row = await db.query.eventMember.findFirst({
        where: { id: invited.id },
      });

      expect(row).toMatchObject({ status: "removed", inviteTokenHash: null });
      expect(await db.query.memberTeam.findMany()).toEqual([]);
    });

    it("refuses to remove the last active organiser", async () => {
      const [organiser] = await listMembers(db, eventId);

      await expect(
        removeMember(db, {
          callerId: aliceId,
          eventId,
          memberId: organiser?.id ?? "",
        })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[eventMember] An event needs at least one organiser",
      });
    });

    it("removes an organiser while another is active", async () => {
      const second = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });

      await removeMember(db, {
        callerId: aliceId,
        eventId,
        memberId: second.id,
      });

      const members = await listMembers(db, eventId);

      expect(members.map(({ email }) => email)).toEqual([alice.email]);
    });

    it("hides an unknown member", async () => {
      await expect(
        removeMember(db, {
          callerId: aliceId,
          eventId,
          memberId: newId("mbr"),
        })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[eventMember] Member not found",
      });
    });
  });

  describe("the caller", () => {
    let bobMember: EventMember;

    // Each is something an active organiser may do to Bob, a host, or to Carol, not yet here.
    const ACTIONS = [
      {
        name: "inviteMember",
        act: async (callerId: string) =>
          await inviteMember(db, {
            callerId,
            eventId,
            email: "carol@example.com",
            role: "organiser",
            inviter: { name: alice.name },
            webUrl: WEB_URL,
          }),
      },
      {
        name: "setMemberRole",
        act: async (callerId: string) =>
          await setMemberRole(db, {
            callerId,
            eventId,
            memberId: bobMember.id,
            role: "organiser",
          }),
      },
      {
        name: "removeMember",
        act: async (callerId: string) =>
          await removeMember(db, {
            callerId,
            eventId,
            memberId: bobMember.id,
          }),
      },
    ];

    const EVENT_NOT_FOUND = {
      code: "NOT_FOUND",
      message: "[event] Event not found",
    };

    const FORBIDDEN = {
      code: "FORBIDDEN",
      message: expect.stringMatching(ORGANISERS_ONLY),
    };

    const addMember = async (
      name: string,
      role: "host" | "organiser",
      status: "active" | "invited" | "removed" = "active",
      onEvent = eventId
    ) =>
      await insertMember(db, {
        eventId: onEvent,
        user: await createUser(db, name),
        role,
        status,
      });

    const allMembers = async () =>
      await db.query.eventMember.findMany({ orderBy: { id: "asc" } });

    // Runs a call that must be refused, and checks that it changed no member and queued no job.
    const expectRefused = async (
      attempt: () => Promise<unknown>,
      error: object
    ) => {
      const before = await allMembers();

      await expect(attempt()).rejects.toMatchObject(error);

      expect(await allMembers()).toEqual(before);
      expect(await db.query.job.findMany()).toEqual([]);
    };

    // Dave, an organiser who becomes a host while his request waits for the event lock.
    const demotedAtTheLock = async () => {
      const dave = await addMember("dave", "organiser");
      changeMemberAsLockIsTaken(client, eventId, {
        memberId: dave.id,
        set: "role = 'host'",
      });

      return dave.id;
    };

    beforeEach(async () => {
      bobMember = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });
    });

    it("must be named, checked by the types", () => {
      // Never called: check-types fails here if the caller can be left out.
      const withoutCaller = [
        async () =>
          // @ts-expect-error: callerId is required
          await inviteMember(db, {
            eventId,
            email: bob.email,
            role: "host",
            inviter: { name: alice.name },
            webUrl: WEB_URL,
          }),
        async () =>
          // @ts-expect-error: callerId is required
          await setMemberRole(db, { eventId, memberId: aliceId, role: "host" }),
        async () =>
          // @ts-expect-error: callerId is required
          await removeMember(db, { eventId, memberId: aliceId }),
        async () =>
          // @ts-expect-error: callerId is required
          await resendInvite(db, {
            eventId,
            memberId: aliceId,
            inviter: { name: alice.name },
            webUrl: WEB_URL,
          }),
      ];

      expect(withoutCaller).toHaveLength(4);
    });

    describe.each(ACTIONS)("of $name", ({ act }) => {
      it.each(["removed", "invited"] as const)(
        "is told there is no such event when %s",
        async (status) => {
          const dave = await addMember("dave", "organiser", status);

          await expectRefused(() => act(dave.id), EVENT_NOT_FOUND);
        }
      );

      it("is told there is no such event when unknown", async () => {
        await expectRefused(() => act(newId("mbr")), EVENT_NOT_FOUND);
      });

      it("is told there is no such event when an organiser of another one", async () => {
        const other = await insertEvent(db);
        const dave = await addMember("dave", "organiser", "active", other.id);

        await expectRefused(() => act(dave.id), EVENT_NOT_FOUND);
      });

      it("is told there is no such event when removed while waiting for the event lock", async () => {
        const dave = await addMember("dave", "organiser");
        changeMemberAsLockIsTaken(client, eventId, {
          memberId: dave.id,
          set: "status = 'removed'",
        });

        await expectRefused(() => act(dave.id), EVENT_NOT_FOUND);
      });
    });

    it("is judged before an unknown member is looked for", async () => {
      const dave = await addMember("dave", "organiser", "removed");
      const change = { callerId: dave.id, eventId, memberId: newId("mbr") };

      await expectRefused(
        () => setMemberRole(db, { ...change, role: "host" }),
        EVENT_NOT_FOUND
      );
      await expectRefused(() => removeMember(db, change), EVENT_NOT_FOUND);
    });

    const inviteCarol = async (callerId: string, role: "host" | "organiser") =>
      await inviteMember(db, {
        callerId,
        eventId,
        email: "carol@example.com",
        role,
        inviter: { name: bob.name },
        webUrl: WEB_URL,
      });

    it("may invite a host, but not an organiser, as a host", async () => {
      await expectRefused(
        () => inviteCarol(bobMember.id, "organiser"),
        FORBIDDEN
      );

      const invited = await inviteCarol(bobMember.id, "host");

      expect(invited).toMatchObject({ role: "host", status: "invited" });
    });

    it("may not invite an organiser once demoted while waiting for the event lock", async () => {
      const daveId = await demotedAtTheLock();

      await expectRefused(() => inviteCarol(daveId, "organiser"), FORBIDDEN);
    });

    it.each(["host", "organiser"] as const)(
      "may not make anyone %s as a host",
      async (role) => {
        const carol = await addMember("carol", "organiser");
        const setRoleOf = (memberId: string) => () =>
          setMemberRole(db, {
            callerId: bobMember.id,
            eventId,
            memberId,
            role,
          });

        await expectRefused(setRoleOf(bobMember.id), FORBIDDEN);
        await expectRefused(setRoleOf(carol.id), FORBIDDEN);
        await expectRefused(setRoleOf(newId("mbr")), FORBIDDEN);
      }
    );

    it("may not set a role once demoted while waiting for the event lock", async () => {
      const daveId = await demotedAtTheLock();

      await expectRefused(
        () =>
          setMemberRole(db, {
            callerId: daveId,
            eventId,
            memberId: bobMember.id,
            role: "organiser",
          }),
        FORBIDDEN
      );
    });

    it.each(["active", "invited"] as const)(
      "may not remove an %s organiser as a host",
      async (status) => {
        const carol = await addMember("carol", "organiser", status);

        await expectRefused(
          () =>
            removeMember(db, {
              callerId: bobMember.id,
              eventId,
              memberId: carol.id,
            }),
          FORBIDDEN
        );
      }
    );

    it("may not remove an organiser once demoted while waiting for the event lock", async () => {
      const daveId = await demotedAtTheLock();

      await expectRefused(
        () =>
          removeMember(db, { callerId: daveId, eventId, memberId: aliceId }),
        FORBIDDEN
      );
    });

    it("may remove another host, then themselves, as a host", async () => {
      const carol = await addMember("carol", "host");
      const callerId = bobMember.id;

      await removeMember(db, { callerId, eventId, memberId: carol.id });
      await removeMember(db, { callerId, eventId, memberId: callerId });

      const members = await listMembers(db, eventId);

      expect(members.map(({ id }) => id)).toEqual([aliceId]);
    });

    it("may demote or remove themselves while another organiser is active", async () => {
      const carol = await addMember("carol", "organiser");
      const dave = await addMember("dave", "organiser");

      const demoted = await setMemberRole(db, {
        callerId: carol.id,
        eventId,
        memberId: carol.id,
        role: "host",
      });
      await removeMember(db, {
        callerId: dave.id,
        eventId,
        memberId: dave.id,
      });

      const members = await listMembers(db, eventId);

      expect(demoted.role).toBe("host");
      expect(members.map(({ id }) => id)).not.toContain(dave.id);
    });

    it("may not, as a host, remove someone made an organiser at the same time", async () => {
      const carol = await addMember("carol", "host");

      const [promotion, removal] = await Promise.allSettled([
        setMemberRole(db, {
          callerId: aliceId,
          eventId,
          memberId: carol.id,
          role: "organiser",
        }),
        removeMember(db, {
          callerId: bobMember.id,
          eventId,
          memberId: carol.id,
        }),
      ]);

      const row = await db.query.eventMember.findFirst({
        where: { id: carol.id },
      });

      expect(promotion.status).toBe("fulfilled");
      expect(removal).toMatchObject({ status: "rejected", reason: FORBIDDEN });
      expect(row).toMatchObject({ role: "organiser", status: "active" });
    });
  });

  describe("findOrganiserId", () => {
    const setMember = async (
      id: string,
      values: Partial<Pick<EventMember, "role" | "status">>
    ) => {
      await db.update(eventMember).set(values).where(eq(eventMember.id, id));
    };

    it("finds the longest-serving active organiser", async () => {
      const bobMember = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });

      expect(await findOrganiserId(db, eventId)).toBe(aliceId);

      await setMember(aliceId, { role: "host" });

      expect(await findOrganiserId(db, eventId)).toBe(bobMember.id);
    });

    it.each(["invited", "removed"] as const)(
      "passes over an organiser who is %s",
      async (status) => {
        await setMember(aliceId, { status });

        expect(await findOrganiserId(db, eventId)).toBeUndefined();
      }
    );

    it("does not look at another event's organisers", async () => {
      const other = await insertEvent(db);

      expect(await findOrganiserId(db, other.id)).toBeUndefined();
    });
  });

  describe("listMembers", () => {
    it("names members from their account, with no name until they accept", async () => {
      await inviteBob();

      const members = await listMembers(db, eventId);

      expect(members.map(({ email, name }) => ({ email, name }))).toEqual([
        { email: alice.email, name: "alice" },
        { email: bob.email, name: null },
      ]);
    });

    it("lists members who are not removed, oldest first, with their teams", async () => {
      const tech = await insertTeam(db, eventId, "Tech");
      const host = await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });
      await setMemberTeams(db, {
        eventId,
        memberId: host.id,
        teamIds: [tech.id],
        allTeams: false,
      });
      const carol = await createUser(db, "carol");
      await insertMember(db, {
        eventId,
        user: carol,
        role: "host",
        status: "removed",
      });

      const members = await listMembers(db, eventId);

      expect(members.map(({ email, teamIds }) => ({ email, teamIds }))).toEqual(
        [
          { email: alice.email, teamIds: [] },
          { email: bob.email, teamIds: [tech.id] },
        ]
      );
    });

    it("never includes the token hash", async () => {
      await inviteBob();

      const members = await listMembers(db, eventId);

      for (const member of members) {
        expect(member).not.toHaveProperty("inviteTokenHash");
      }
    });
  });
});
