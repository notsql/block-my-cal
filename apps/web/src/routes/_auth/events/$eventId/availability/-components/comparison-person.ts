import type { Member } from "../../-components/people-types";
import { nameOf } from "../../-components/schedule/host-groups";

export interface ComparisonPerson {
  id: string;
  // Their email, until they give a name.
  isEmail: boolean;
  name: string;
}

// The viewer first, then the others in the order given.
export const comparisonPeople = (
  viewerId: string,
  others: Member[]
): ComparisonPerson[] => [
  { id: viewerId, isEmail: false, name: "You" },
  ...others.map((member) => ({
    id: member.id,
    isEmail: member.name === null,
    name: nameOf(member),
  })),
];
