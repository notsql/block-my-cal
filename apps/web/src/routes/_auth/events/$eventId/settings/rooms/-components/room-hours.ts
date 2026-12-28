import { roomNameSchema } from "@bmc/models/room";
import { z } from "zod";

import { minutesOfDay } from "@/lib/zoned-clock-time";

import { eventDays } from "../../../-components/event-days";
import type { RoomEvent } from "./room-types";

export const HoursChoice = {
  Daily: "daily",
  Later: "later",
} as const;
export type HoursChoice = (typeof HoursChoice)[keyof typeof HoursChoice];

// When a new room is free. Kept as one form value, so changing any part of it clears an
// error about another.
export interface RoomHours {
  choice: HoursChoice;
  // Minutes after midnight.
  from: number;
  to: number;
  // 0 is Sunday.
  weekdays: number[];
}

const MINUTES_PER_DAY = 1440;
const NINE = 540;
const FIVE = 1020;
const QUARTER = 15;
const WEEK = [0, 1, 2, 3, 4, 5, 6];
const SATURDAY = 6;
// A Sunday, which the names of the week count from.
const SUNDAY = Date.UTC(2023, 0, 1);

const longDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  timeZone: "UTC",
});
const shortDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});

// 1 → "Monday" and "Mon".
export const weekdayNames = (
  weekday: number
): { long: string; short: string } => {
  const date = new Date(SUNDAY);
  date.setUTCDate(date.getUTCDate() + weekday);

  return { long: longDay.format(date), short: shortDay.format(date) };
};

// The weekdays that occur in the event's dates, in the person's week order.
export const eventWeekdays = (
  event: RoomEvent,
  weekStartsOn: number
): number[] => {
  const occurring = new Set(
    eventDays(event).map((day) => new Date(day).getUTCDay())
  );

  return WEEK.map((index) => (weekStartsOn + index) % WEEK.length).filter(
    (weekday) => occurring.has(weekday)
  );
};

// The form only offers quarter hours, so any other time gives way to the usual one.
const quarterHour = (time: string | null, usual: number): number => {
  const minutes = time === null ? usual : minutesOfDay(time);

  return minutes % QUARTER === 0 ? minutes : usual;
};

// The event's working hours, as near as the form can show them.
const workingHours = ({
  endTime,
  startTime,
}: RoomEvent): Pick<RoomHours, "from" | "to"> => {
  const from = quarterHour(startTime, NINE);
  const to = quarterHour(endTime, FIVE);

  return to > from ? { from, to } : { from: NINE, to: FIVE };
};

export const defaultRoomHours = (event: RoomEvent): RoomHours => {
  const weekdays = eventWeekdays(event, 0);
  const working = weekdays.filter((weekday) => weekday % SATURDAY !== 0);

  return {
    choice: HoursChoice.Daily,
    ...workingHours(event),
    weekdays: working.length === 0 ? weekdays : working,
  };
};

// Ending at midnight means the end of that day.
export const endMinutes = (to: number): number =>
  to === 0 ? MINUTES_PER_DAY : to;

const roomHoursSchema = z
  .object({
    choice: z.enum(HoursChoice),
    from: z.number(),
    to: z.number(),
    weekdays: z.array(z.number()),
  })
  .superRefine(({ choice, from, to, weekdays }, context) => {
    if (choice === HoursChoice.Later) {
      return;
    }

    if (endMinutes(to) <= from) {
      context.addIssue({
        code: "custom",
        message: "Choose an end time after the start.",
      });
    }

    if (weekdays.length === 0) {
      context.addIssue({
        code: "custom",
        message: "Choose at least one day.",
      });
    }
  });

export const newRoomSchema = roomNameSchema.extend({ hours: roomHoursSchema });
