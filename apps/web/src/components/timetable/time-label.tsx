// A row's time, up beside the line the row starts on. Unless shown, it is for screen readers.
// It takes no height, so a short row stays short.
export const TimeLabel = ({
  shown,
  time,
}: {
  shown: boolean;
  time: string;
}) => (
  <span className={shown ? "relative -top-2 block h-0 pr-1" : "sr-only"}>
    {time}
  </span>
);
