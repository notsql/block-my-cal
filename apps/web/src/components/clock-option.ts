export const NONE_PICKED: ReadonlySet<number> = new Set();

// One half of a clock time: the hours or the minutes on offer.
export interface ClockOptionsProps {
  format: (value: number) => string;
  label: string;
  onChange: (value: number) => void;
  options: number[];
  // Those holding a guest's pick, which carry a dot.
  picked?: ReadonlySet<number>;
  // It may no longer be on offer.
  value: number | null;
}

// Undefined leaves the option named by its own text.
export const pickedName = (label: string, picked: boolean) =>
  picked ? `${label}, guest's pick` : undefined;
