import type { Database } from "@bmc/db";
import type { DeletionView } from "@bmc/models/account";
import { MemberRole } from "@bmc/models/event-member";

import { moduleError } from "../lib/errors";
import type { SignIn } from "./account.service";
import {
  deleteUser,
  isRecentSignIn,
  lockUser,
  signInAgain,
} from "./account.service";
import { enqueueSheetSync } from "./connection.service";
import type { Membership } from "./event.service";
import {
  findEvent,
  listMembershipEventIds,
  listMemberships,
} from "./event.service";
import { removeLockedMember } from "./meeting-repair.service";
import { lockEventsForAssignment } from "./scheduling.service";

const isSoleOrganiser = ({ otherOrganiserId, role }: Membership): boolean =>
  role === MemberRole.Organiser && otherOrganiserId === undefined;

export const previewDeletion = async (
  db: Database,
  signIn: SignIn
): Promise<DeletionView> => {
  const [recentSignIn, memberships] = await Promise.all([
    isRecentSignIn(db, signIn),
    listMemberships(db, signIn.userId),
  ]);

  return {
    recentSignIn,
    soleOrganiserOf: memberships
      .filter(isSoleOrganiser)
      .map(({ event }) => event),
    leaves: memberships
      .filter((membership) => !isSoleOrganiser(membership))
      .map(({ event }) => event),
  };
};

interface Deletion {
  email: string;
  now: Date;
  signIn: SignIn;
}

// False, with nothing changed, when an event was joined or created before the locks were held.
const tryDeleteAccount = async (
  tx: Database,
  { email, now, signIn }: Deletion
): Promise<boolean> => {
  const { userId } = signIn;

  // Each lock is awaited before the next. The events come first, as in every other change to
  // them, so nothing holding an event waits for this person's row while this waits for the
  // event. Once the row is locked nobody can add a membership, login or session to it.
  const lockedIds = await listMembershipEventIds(tx, userId);
  await lockEventsForAssignment(tx, lockedIds);
  const person = await lockUser(tx, userId);

  const [recentSignIn, memberships] = await Promise.all([
    isRecentSignIn(tx, signIn),
    listMemberships(tx, userId),
  ]);

  if (!(person && recentSignIn)) {
    throw signInAgain();
  }

  if (email.trim().toLowerCase() !== person.email.toLowerCase()) {
    throw moduleError(
      "account",
      "BAD_REQUEST",
      "That isn't your email address"
    );
  }

  if (memberships.some(({ event }) => !lockedIds.includes(event.id))) {
    return false;
  }

  if (memberships.some(isSoleOrganiser)) {
    throw moduleError(
      "account",
      "CONFLICT",
      "Hand over or delete the events only you organise first"
    );
  }

  for (const { event, memberId, otherOrganiserId } of memberships) {
    // biome-ignore lint/performance/noAwaitInLoops: each event's repairs see the last one's.
    await removeLockedMember(tx, {
      callerId: memberId,
      event: await findEvent(tx, event.id),
      eventId: event.id,
      memberId,
      now,
      // With no organiser left, the email goes out without a reply address.
      replyToId: otherOrganiserId ?? memberId,
    });
  }

  await deleteUser(tx, userId);

  // Afterwards, so a sheet that was connected through this person's login is not synced.
  await Promise.all(
    memberships.map(({ event }) => enqueueSheetSync(tx, event.id))
  );

  return true;
};

// Tries again from the start rather than locking a new event late, which could deadlock.
export const deleteAccount = async (
  db: Database,
  request: Deletion
): Promise<void> => {
  const deleted = await db.transaction(
    async (tx) => await tryDeleteAccount(tx, request)
  );

  if (!deleted) {
    await deleteAccount(db, request);
  }
};
