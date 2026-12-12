export const MemberRole = {
  Organiser: "organiser",
  Host: "host",
} as const;
export type MemberRole = (typeof MemberRole)[keyof typeof MemberRole];

export const MemberStatus = {
  Invited: "invited",
  Active: "active",
  Removed: "removed",
} as const;
export type MemberStatus = (typeof MemberStatus)[keyof typeof MemberStatus];

// What the API returns for a member: never the invite token hash.
export interface MemberView {
  allTeams: boolean;
  email: string;
  eventId: string;
  id: string;
  role: MemberRole;
  status: MemberStatus;
  teamIds: string[];
  userId: string | null;
}

// A member as the event's member list shows them: named from their account,
// so null until they accept their invite.
export interface ListedMember extends MemberView {
  name: string | null;
}
