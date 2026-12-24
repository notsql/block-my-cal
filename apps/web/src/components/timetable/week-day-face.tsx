// UTC, as a date-only ISO string parses as UTC midnight.
const letterFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "narrow",
  timeZone: "UTC",
});

// A day as the week row writes it: its weekday's letter over its number.
export const WeekDayFace = ({ day }: { day: string }) => {
  const date = new Date(day);

  return (
    <>
      <span className="text-muted-foreground text-xs font-normal">
        {letterFormat.format(date)}
      </span>
      <span className="text-base tabular-nums">{date.getUTCDate()}</span>
    </>
  );
};
