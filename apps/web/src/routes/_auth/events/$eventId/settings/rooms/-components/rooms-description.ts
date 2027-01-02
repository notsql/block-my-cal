export const roomsDescription = (requireRoom: boolean): string =>
  `Each room holds one meeting at a time, and only during the time you mark for it. ${
    requireRoom
      ? "Guests are only offered times when a room is free."
      : "When no room is free, the meeting is drafted without one."
  }`;
