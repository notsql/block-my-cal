// What a guest finds on a day: nothing free, free times, or times they picked.
export const DayState = {
  Free: "free",
  None: "none",
  Picked: "picked",
} as const;
export type DayState = (typeof DayState)[keyof typeof DayState];

// By ISO date; a day left out has no free times.
export type DayStates = Map<string, DayState>;

export const DAY_STATE_LABEL: Record<DayState, string> = {
  [DayState.Free]: "has free times",
  [DayState.None]: "no free times",
  [DayState.Picked]: "has times you picked",
};

export const stateOn = (states: DayStates, day: string): DayState =>
  states.get(day) ?? DayState.None;
