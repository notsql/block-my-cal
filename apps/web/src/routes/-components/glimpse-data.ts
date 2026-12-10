// Synthetic people and times for the landing-page product picture; not real data.
export const GLIMPSE_EVENT = "Robotics Society Recruitment";

export const TeamTone = {
  Design: "bg-team-1",
  Engineering: "bg-team-2",
  Marketing: "bg-team-3",
} as const;
export type TeamName = keyof typeof TeamTone;

export const DraftState = {
  Draft: "Draft",
  Sent: "Sent",
  Accepted: "Accepted",
} as const;
export type DraftState = (typeof DraftState)[keyof typeof DraftState];

export interface GlimpseMeeting {
  guest: string;
  state: DraftState;
  teams: TeamName[];
  when: string;
}

export const GLIMPSE_MEETINGS: GlimpseMeeting[] = [
  {
    guest: "Aisha Rahman",
    teams: ["Design", "Engineering"],
    when: "Tue 14/01 · 15:00",
    state: DraftState.Draft,
  },
  {
    guest: "Ben Carter",
    teams: ["Engineering"],
    when: "Tue 14/01 · 16:00",
    state: DraftState.Draft,
  },
  {
    guest: "Chloe Lim",
    teams: ["Design", "Marketing"],
    when: "Wed 15/01 · 11:00",
    state: DraftState.Draft,
  },
  {
    guest: "Dev Patel",
    teams: ["Marketing"],
    when: "Mon 13/01 · 12:00",
    state: DraftState.Sent,
  },
  {
    guest: "Emma Wong",
    teams: ["Design", "Engineering", "Marketing"],
    when: "Mon 13/01 · 11:00",
    state: DraftState.Accepted,
  },
];

export interface GlimpseDay {
  label: string;
  slots: { time: string; picked: boolean }[];
}

export const GLIMPSE_DAYS: GlimpseDay[] = [
  {
    label: "Tue 14/01",
    slots: [
      { time: "15:00", picked: true },
      { time: "16:00", picked: false },
    ],
  },
  {
    label: "Wed 15/01",
    slots: [
      { time: "11:00", picked: true },
      { time: "14:00", picked: false },
      { time: "15:00", picked: true },
    ],
  },
];
