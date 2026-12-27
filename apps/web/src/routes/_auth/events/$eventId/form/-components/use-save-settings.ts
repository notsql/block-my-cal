import type { EventSettings } from "@bmc/models/event";
import { useRef } from "react";

import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";

import type { EventDetail } from "../../-components/event-detail";
import {
  changedSettings,
  useUpdateSettings,
} from "../../-components/use-update-settings";
import { returnsFocus, SaveCause } from "./save-cause";
import type { Builder } from "./use-form-builder";

// Saves some of the event's settings from an editor, leaving the others as they are.
export const useSaveSettings = ({
  builder,
  event,
  openerId,
  startsAt,
}: {
  builder: Builder;
  event: EventDetail;
  // The button that opened the editor.
  openerId: string;
  // What takes focus as the editor opens, for fields that cannot by themselves.
  startsAt?: string;
}) => {
  const { close, setNews, stay } = builder;
  const requestFocus = useFocusRequest(startsAt);
  const causeRef = useRef<SaveCause>(SaveCause.Enter);
  const { error, isPending, mutateAsync } = useUpdateSettings(event);

  const save = async (changed: Partial<EventSettings>) => {
    // Cleared so that screen readers hear of each save.
    setNews("");

    // Not called once this editor has gone, so a late answer cannot close another.
    await mutateAsync(changedSettings(event, changed), {
      onError: stay,
      onSuccess: () => {
        setNews("Saved");
        close(returnsFocus(causeRef.current) ? openerId : undefined);
      },
    });
  };
  const showProblem = () => {
    if (stay() || causeRef.current !== SaveCause.MovedOn) {
      requestFocus(FIRST_PROBLEM);
    }
  };

  return {
    // For the form around the editor.
    editorProps: { builder, causeRef, error, isPending, openerId },
    save,
    showProblem,
  };
};
