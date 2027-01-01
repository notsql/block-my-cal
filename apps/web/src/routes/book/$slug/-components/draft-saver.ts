import type { GuestDraft } from "@bmc/models/guest";

import { mergeRanges } from "@/components/timetable/ranges";
import { isRefusal } from "@/lib/is-refusal";
import { client } from "@/utils/orpc";

import { addressKey } from "./use-email-code";

// How long the guest pauses before a save.
const SETTLE_MS = 2000;
// The API takes 3 saves a minute for an address.
const SPACING_MS = 20_000;

export interface Saveable {
  draft: GuestDraft;
  email: string;
  proof: string;
  slug: string;
}

// Everything that counts as a change, as text to compare.
export const contentsOf = ({
  draft,
  email,
}: Omit<Saveable, "proof" | "slug">) =>
  JSON.stringify([
    addressKey(email),
    draft.name,
    draft.answers,
    draft.teamIds,
    mergeRanges(draft.times).map(({ endsAt, startsAt }) => [startsAt, endsAt]),
  ]);

// Saves the latest of what it is given, one save at a time and spaced out. A save that fails
// is tried again, and says nothing: the booking reports any problem that lasts.
export const createDraftSaver = (
  // Given null when it is no longer known what the server has.
  onAnswered: (saved: Saveable | null) => void
) => {
  // What the server has for each address, as far as this page knows.
  const kept = new Map<string, string>();
  // Proofs whose address can't save again without a new one.
  const refused = new Set<string>();
  let latest: Saveable | null = null;
  let attemptedAt = 0;
  let changedAt = 0;
  let isSaving = false;
  let isStopped = false;
  // The page was hidden during a save, so the next one goes straight after it.
  let isUrgent = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const nextToSave = (): Saveable | null => {
    if (latest === null || isSaving || isStopped || refused.has(latest.proof)) {
      return null;
    }

    return kept.get(addressKey(latest.email)) === contentsOf(latest)
      ? null
      : latest;
  };

  const schedule = () => {
    clearTimeout(timer);

    if (nextToSave() === null) {
      return;
    }

    const dueAt = Math.max(changedAt + SETTLE_MS, attemptedAt + SPACING_MS);
    timer = setTimeout(save, Math.max(dueAt - Date.now(), 0));
  };

  const save = async (): Promise<void> => {
    const next = nextToSave();
    clearTimeout(timer);

    if (next === null) {
      return;
    }

    const { draft, email, proof, slug } = next;
    isSaving = true;
    attemptedAt = Date.now();

    try {
      await client.guestBooking.saveDraft({ ...draft, email, proof, slug });
      kept.set(addressKey(email), contentsOf(next));
      onAnswered(next);
    } catch (failure) {
      // It may have been saved all the same.
      kept.delete(addressKey(email));
      onAnswered(null);

      if (isRefusal(failure, "CONFLICT") || isRefusal(failure, "FORBIDDEN")) {
        refused.add(proof);
      }
    }

    const goesStraightOn = isUrgent;
    isSaving = false;
    isUrgent = false;

    if (goesStraightOn) {
      await save();
      return;
    }

    schedule();
  };

  return {
    // What was just put on the page is what the server has.
    markLoaded: (loaded: Omit<Saveable, "proof" | "slug">) => {
      kept.set(addressKey(loaded.email), contentsOf(loaded));
    },
    resume: () => {
      isStopped = false;
      schedule();
    },
    saveNow: () => {
      isUrgent = isSaving;
      save();
    },
    // For a booking, which no save may follow.
    stop: () => {
      isStopped = true;
      clearTimeout(timer);
    },
    // Null while there is nothing that may be saved.
    update: (next: Saveable | null) => {
      if (
        next !== null &&
        (latest === null || contentsOf(latest) !== contentsOf(next))
      ) {
        changedAt = Date.now();
      }

      latest = next;
      schedule();
    },
  };
};
