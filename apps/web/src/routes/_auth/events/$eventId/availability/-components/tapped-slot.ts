// The time last tapped on everyone's calendar, held until it is tapped again. By day and time
// rather than place, so it can only ever mean the time that was tapped.
export interface TappedSlot {
  day: string;
  // Minutes from midnight.
  start: number;
}

export type TappedSlotStore = ReturnType<typeof createTappedSlot>;

export const isSameSlot = (a: TappedSlot | null, b: TappedSlot): boolean =>
  a?.day === b.day && a.start === b.start;

// A store rather than state, so that a tap redraws only the cells it outlines or clears, out of
// the calendar's hundreds.
export const createTappedSlot = () => {
  const listeners = new Set<() => void>();
  let tapped: TappedSlot | null = null;

  const set = (slot: TappedSlot | null) => {
    tapped = slot;

    for (const listener of listeners) {
      listener();
    }
  };

  return {
    clear: () => set(null),
    get: () => tapped,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    toggle: (slot: TappedSlot) => set(isSameSlot(tapped, slot) ? null : slot),
  };
};
