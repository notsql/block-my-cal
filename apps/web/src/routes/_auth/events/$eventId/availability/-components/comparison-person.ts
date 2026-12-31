import type { Member } from "../../-components/people-types";
import { nameOf } from "../../-components/schedule/host-groups";

export interface ComparisonPerson {
  id: string;
  name: string;
}

// The viewer first, then the others in the order given.
export const comparisonPeople = (
  viewerId: string,
  others: Member[]
): ComparisonPerson[] => [
  { id: viewerId, name: "You" },
  ...others.map((member) => ({ id: member.id, name: nameOf(member) })),
];
