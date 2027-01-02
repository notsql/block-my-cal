import type { CSSProperties } from "react";

import type { PlacedMeeting } from "./calendar-cells";

const MINUTES_PER_HOUR = 60;

type BlockPlace = CSSProperties &
  Record<
    "--block-from" | "--block-hours" | "--block-lane" | "--block-lanes",
    number
  >;

// What the grid-block utility in globals.css works from.
export const blockPlace = ({
  fromMinutes,
  lane,
  lanes,
  minutes,
}: PlacedMeeting): BlockPlace => ({
  "--block-from": fromMinutes / MINUTES_PER_HOUR,
  "--block-hours": minutes / MINUTES_PER_HOUR,
  "--block-lane": lane,
  "--block-lanes": lanes,
});
