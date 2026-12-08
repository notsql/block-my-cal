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
