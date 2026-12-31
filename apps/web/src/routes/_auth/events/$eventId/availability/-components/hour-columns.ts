const MINUTES_PER_HOUR = 60;
const HALF_HOUR = 30;

export interface HourColumn {
  // Short cells label the hours only.
  shown: boolean;
  // How many cells it heads.
  span: number;
  start: number;
}

const dividesHour = (cell: number): boolean => MINUTES_PER_HOUR % cell === 0;

// The headings over the cells: one an hour, or one a cell when cells don't divide an hour.
export const hourColumns = (starts: number[], cell: number): HourColumn[] => {
  if (!dividesHour(cell)) {
    return starts.map((start) => ({ shown: true, span: 1, start }));
  }

  const columns: HourColumn[] = [];

  for (const start of starts) {
    const onHour = start % MINUTES_PER_HOUR === 0;
    const last = columns.at(-1);

    if (last === undefined || onHour) {
      columns.push({ shown: onHour, span: 1, start });
      continue;
    }

    last.span += 1;
  }

  return columns;
};

// Wide enough for the labels and ticks. 12 hours of half-hour cells just fit a panel.
export const cellWidth = (cell: number): string => {
  if (!dividesHour(cell) || cell > HALF_HOUR) {
    return "min-w-14";
  }

  return cell === HALF_HOUR ? "min-w-6.5" : "min-w-5";
};

// The line before a cell. The name column draws its own, which stays put as the hours scroll.
export const cellLine = (start: number): string =>
  start % MINUTES_PER_HOUR === 0
    ? "border-l border-l-border nth-2:border-l-0"
    : "border-l border-l-grid-line nth-2:border-l-0";
