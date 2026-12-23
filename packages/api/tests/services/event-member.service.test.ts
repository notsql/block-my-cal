import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { eventMember } from "@bmc/db/schema/event-member";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { hashToken } from "../../src/lib/token";
import {
  acceptInvite,
  activateMember,
  inviteMember,
  listMembers,
  removeMember,
  resendInvite,
  setMemberRole,
  setMemberTeams,
} from "../../src/services/event-member.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
  insertTeam,
  WEB_URL,
} from "../helpers/db";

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
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let eventId: string;

  const inviteBob = async (role: "host" | "organiser" = "host") =>
    await inviteMember(db, {
      eventId,
      email: bob.email,
      role,
      inviter: alice,
      webUrl: WEB_URL,
    });

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
    eventId = (await insertEvent(db, { name: "Committee interviews" })).id;
    await insertMember(db, {
      eventId,
      user: alice,
      role: "organiser",
      status: "active",
    });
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
        eventId,
        email: "Carol@Example.com",
        role: "host",
        inviter: alice,
        webUrl: WEB_URL,
      });

      expect(invited.email).toBe("carol@example.com");
    });

    it("writes one invitation email job with a working link", async () => {
      const invited = await inviteBob();

      const jobs = await db.query.job.findMany();

      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toMatchObject({ kind: "email.send", status: "pending" });
      expect(jobs[0]?.payload).toMatchObject({
        to: bob.email,
        replyTo: alice.email,
        subject: "You're invited to help run Committee interviews",
      });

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
        eventId,
        memberId: invited.id,
        inviter: alice,
        webUrl: WEB_URL,
      });

      const jobs = await db.query.job.findMany();

      expect(jobs).toHaveLength(2);
      await expect(
        acceptInvite(db, { token: oldToken, user: bob })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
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
          eventId,
          memberId: active.id,
          inviter: alice,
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
          eventId,
          memberId: elsewhere.id,
          inviter: alice,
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
        eventId,
        email: "BOB@example.com",
        role: "host",
        inviter: alice,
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

      await setMemberRole(db, { eventId, memberId: second.id, role: "host" });

      const row = await db.query.eventMember.findFirst({
        where: { id: second.id },
      });

      expect(row?.role).toBe("host");
    });

    it("refuses to make the last active organiser a host", async () => {
      const [organiser] = await listMembers(db, eventId);

      await expect(
        setMemberRole(db, {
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
        setMemberRole(db, { eventId, memberId: newId("mbr"), role: "host" })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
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
        callerRole: "organiser",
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
          callerRole: "organiser",
          eventId,
          memberId: organiser?.id ?? "",
        })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[eventMember] An event needs at least one organiser",
      });
    });

    it("forbids a host to remove an organiser while another is active", async () => {
      const second = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });

      await expect(
        removeMember(db, { callerRole: "host", eventId, memberId: second.id })
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: expect.stringMatching(ORGANISERS_ONLY),
      });

      const row = await db.query.eventMember.findFirst({
        where: { id: second.id },
      });

      expect(row).toEqual(second);
    });

    it("needs the caller's role, checked by the types", () => {
      // Never called: check-types fails here if the role can be left out.
      const withoutCallerRole = async () =>
        // @ts-expect-error: callerRole is required
        await removeMember(db, { eventId, memberId: newId("mbr") });

      expect(withoutCallerRole).toBeTypeOf("function");
    });

    it("removes an organiser while another is active", async () => {
      const second = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });

      await removeMember(db, {
        callerRole: "organiser",
        eventId,
        memberId: second.id,
      });

      const members = await listMembers(db, eventId);

      expect(members.map(({ email }) => email)).toEqual([alice.email]);
    });

    it("hides an unknown member", async () => {
      await expect(
        removeMember(db, {
          callerRole: "organiser",
          eventId,
          memberId: newId("mbr"),
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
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
