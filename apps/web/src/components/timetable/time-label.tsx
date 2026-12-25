// A row's time, up beside the line the row starts on. Unless shown, it is for screen readers.
export const TimeLabel = ({
  shown,
  time,
}: {
  shown: boolean;
  time: string;
}) => (
  <span className={shown ? "relative -top-2 pr-1" : "sr-only"}>{time}</span>
);
