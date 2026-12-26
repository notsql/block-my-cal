import type { ReactNode } from "react";
import { useState } from "react";

import type { AnsweringGuest } from "./answers-dialog";
import { AnswersDialog } from "./answers-dialog";
import { useAsksQuestions } from "./use-asks-questions";
import { ViewAnswersItems } from "./view-answers-items";

// What a menu needs to open these guests' answers: its items, and the dialog that goes beside
// it. Both are null while the event asks no questions.
export const useViewAnswers = (
  eventId: string,
  guests: AnsweringGuest[]
): { dialog: ReactNode; items: ReactNode } => {
  const asksQuestions = useAsksQuestions(eventId);
  // Kept once closed, so the dialog does not empty as it fades out.
  const [viewed, setViewed] = useState<AnsweringGuest | null>(null);
  const [open, setOpen] = useState(false);

  const view = (guest: AnsweringGuest) => {
    setViewed(guest);
    setOpen(true);
  };

  return {
    dialog:
      viewed === null ? null : (
        <AnswersDialog
          eventId={eventId}
          guest={viewed}
          onOpenChange={setOpen}
          open={open}
        />
      ),
    items: asksQuestions ? (
      <ViewAnswersItems guests={guests} onView={view} />
    ) : null,
  };
};
