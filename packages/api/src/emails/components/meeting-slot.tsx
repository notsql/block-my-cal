/** @jsxImportSource hono/jsx */
import type { MeetingTime } from "../meeting-time";
import { describeMeetingClock, describeMeetingDay } from "../meeting-time";
import { colour } from "./theme";

// The meeting as the app draws a booked slot: the day, a solid cobalt block with the white
// 24-hour time, then the zone and room.
export const MeetingSlot = ({ time }: { time: MeetingTime }) => {
  const place =
    time.roomName === null
      ? time.timeZone
      : `${time.timeZone} · ${time.roomName}`;

  return (
    <table
      cellPadding="0"
      cellSpacing="0"
      role="presentation"
      style={{ margin: "8px 0 24px", width: "100%" }}
    >
      <tr>
        <td
          style={{
            color: colour.ink,
            fontSize: "14px",
            fontVariantNumeric: "tabular-nums",
            fontWeight: "600",
            lineHeight: "20px",
            paddingBottom: "8px",
          }}
        >
          {describeMeetingDay(time)}
        </td>
      </tr>
      <tr>
        <td
          style={{
            backgroundColor: colour.cobalt,
            borderRadius: "8px",
            color: colour.inkOn,
            fontSize: "18px",
            fontVariantNumeric: "tabular-nums",
            fontWeight: "600",
            letterSpacing: "-0.02em",
            lineHeight: "24px",
            padding: "14px 16px",
          }}
        >
          {describeMeetingClock(time)}
        </td>
      </tr>
      <tr>
        <td
          style={{
            color: colour.muted,
            fontSize: "13px",
            lineHeight: "20px",
            paddingTop: "8px",
          }}
        >
          {place}
        </td>
      </tr>
    </table>
  );
};
