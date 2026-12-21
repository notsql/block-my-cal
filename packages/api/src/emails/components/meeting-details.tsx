/** @jsxImportSource hono/jsx */
import type { Child } from "hono/jsx";

import type { MeetingTime } from "../meeting-time";
import { describeMeetingClock, describeMeetingDay } from "../meeting-time";
import { colour } from "./theme";

interface Detail {
  label: string;
  value: Child;
}

const labelStyle = {
  color: colour.muted,
  fontSize: "13px",
  lineHeight: "24px",
  padding: "12px 16px 12px 20px",
  verticalAlign: "top",
  whiteSpace: "nowrap",
  width: "72px",
};

const valueStyle = {
  color: colour.ink,
  fontSize: "15px",
  fontVariantNumeric: "tabular-nums",
  fontWeight: "500",
  lineHeight: "24px",
  padding: "12px 20px 12px 0",
  verticalAlign: "top",
};

const Zone = ({ timeZone }: { timeZone: string }) => (
  <span
    style={{
      color: colour.muted,
      fontSize: "13px",
      fontWeight: "400",
      whiteSpace: "nowrap",
    }}
  >
    &nbsp;&nbsp;{timeZone}
  </span>
);

// A live meeting's time is drawn as the app draws a booked slot: a small solid cobalt block
// with white tabular figures. A cancelled one is struck through, since it no longer holds.
const Slot = ({
  cancelled,
  time,
}: {
  cancelled: boolean;
  time: MeetingTime;
}) => {
  if (cancelled) {
    return (
      <>
        <span style={{ textDecoration: "line-through", whiteSpace: "nowrap" }}>
          {describeMeetingClock(time)}
        </span>
        <Zone timeZone={time.timeZone} />
      </>
    );
  }

  return (
    <>
      <span
        style={{
          backgroundColor: colour.cobalt,
          borderRadius: "6px",
          color: colour.inkOn,
          fontWeight: "600",
          padding: "3px 8px",
          whiteSpace: "nowrap",
        }}
      >
        {describeMeetingClock(time)}
      </span>
      <Zone timeZone={time.timeZone} />
    </>
  );
};

const meetingDetails = (time: MeetingTime, cancelled: boolean): Detail[] => {
  const details: Detail[] = [
    { label: "Date", value: describeMeetingDay(time) },
    { label: "Time", value: <Slot cancelled={cancelled} time={time} /> },
  ];

  if (time.roomName !== null) {
    details.push({ label: "Where", value: time.roomName });
  }

  return details;
};

const Names = ({ names }: { names: string[] }) => (
  <>
    {names.map((name) => (
      <div key={name}>{name}</div>
    ))}
  </>
);

// Every fact about the meeting in one hairline panel, each row a label and its value, so
// no one detail outshouts the rest.
export const MeetingDetails = ({
  cancelled,
  list,
  time,
}: {
  cancelled: boolean;
  list?: { items: string[]; label: string };
  time?: MeetingTime;
}) => {
  const details = time ? meetingDetails(time, cancelled) : [];

  if (list) {
    details.push({ label: list.label, value: <Names names={list.items} /> });
  }

  return (
    <table
      cellPadding="0"
      cellSpacing="0"
      data-details=""
      role="presentation"
      style={{
        backgroundColor: colour.mist,
        borderCollapse: "separate",
        borderRadius: "8px",
        margin: "8px 0 24px",
        width: "100%",
      }}
    >
      {details.map((detail, index) => {
        const divider = index === 0 ? "none" : `1px solid ${colour.border}`;

        return (
          <tr key={detail.label}>
            <td style={{ ...labelStyle, borderTop: divider }}>
              {detail.label}
            </td>
            <td style={{ ...valueStyle, borderTop: divider }}>
              {detail.value}
            </td>
          </tr>
        );
      })}
    </table>
  );
};
