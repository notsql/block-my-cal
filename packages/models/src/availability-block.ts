// Whose availability a block is: a member's or a room's, never both.
export type Owner = { memberId: string } | { roomId: string };

export interface BlockView {
  endsAt: Date;
  id: string;
  startsAt: Date;
}
