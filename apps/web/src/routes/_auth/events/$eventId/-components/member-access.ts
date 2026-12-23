import { MemberRole, MemberStatus } from "@bmc/models/event-member";

import type { Member } from "./people-types";

const isActiveOrganiser = (member: Member): boolean =>
  member.role === MemberRole.Organiser && member.status === MemberStatus.Active;

// The API refuses to leave an event with no active organiser, so the button is not offered.
export const canRemoveMember = (members: Member[], member: Member): boolean => {
  if (!isActiveOrganiser(member)) {
    return true;
  }

  return members.some(
    (other) => other.id !== member.id && isActiveOrganiser(other)
  );
};

// False until the member list has loaded, when the role is not yet known.
export const isOrganiser = (
  members: Member[] | undefined,
  userId: string
): boolean =>
  members?.find((member) => member.userId === userId)?.role ===
  MemberRole.Organiser;
