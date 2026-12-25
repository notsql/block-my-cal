import { useState } from "react";

// Which guests are picked, and whether the phone's list is in select mode. The wide
// table's ticks share the picks but have no mode, nor does the calendar.
export const useGuestSelection = (hasMode: boolean) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [started, setStarted] = useState(false);
  const selecting = hasMode && started;

  const changeMany = (guestIds: string[], isSelected: boolean) => {
    setSelected((current) => {
      const next = new Set(current);

      for (const id of guestIds) {
        if (isSelected) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }

      return next;
    });
  };
  const change = (guestId: string, isSelected: boolean) => {
    changeMany([guestId], isSelected);
  };
  const clear = () => {
    setSelected(new Set());
  };
  const start = (guestIds: string[]) => {
    setSelected(new Set(guestIds));
    setStarted(true);
  };
  const end = () => {
    clear();
    setStarted(false);
  };

  return {
    canStart: hasMode && !started,
    change,
    changeMany,
    clear,
    end,
    selected,
    selecting,
    start,
  };
};
