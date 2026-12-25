// The lengths the API accepts: 5 to 480 minutes, in steps of 5.
export const SLOT_STEP = 5;
export const LONGEST_SLOT = 480;

// The accepted length nearest to what was typed; null when it is not a number.
export const toSlotMinutes = (typed: string): number | null => {
  const minutes = Number(typed);

  if (typed.trim() === "" || !Number.isFinite(minutes)) {
    return null;
  }

  const rounded = Math.round(minutes / SLOT_STEP) * SLOT_STEP;

  return Math.min(LONGEST_SLOT, Math.max(SLOT_STEP, rounded));
};
