// How far along the booking is: one bar per step, filled up to the current one.
export const BookingSteps = ({
  current,
  labels,
}: {
  current: number;
  labels: string[];
}) => (
  <ol
    aria-label="Steps"
    className={
      labels.length === 3 ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"
    }
  >
    {labels.map((label, index) => (
      <li
        aria-current={index === current ? "step" : undefined}
        className={
          index === current
            ? "flex flex-col gap-1.5 text-xs font-medium"
            : "text-muted-foreground flex flex-col gap-1.5 text-xs"
        }
        key={label}
      >
        <span
          aria-hidden="true"
          className={
            index <= current
              ? "bg-foreground h-1 rounded-full"
              : "bg-border h-1 rounded-full"
          }
        />
        {label}
      </li>
    ))}
  </ol>
);
