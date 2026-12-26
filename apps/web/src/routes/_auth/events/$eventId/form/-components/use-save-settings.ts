import type { EventSettings } from "@bmc/models/event";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { eventToSettings } from "../../settings/-components/event-to-settings";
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
  const { close, eventId, setNews, stay } = builder;
  const queryClient = useQueryClient();
  const requestFocus = useFocusRequest(startsAt);
  const causeRef = useRef<SaveCause>(SaveCause.Enter);
  const { error, isPending, mutateAsync } = useMutation(
    orpc.event.update.mutationOptions({
      // Fails when offline, rather than waiting where the editor cannot be cancelled.
      networkMode: "always",
      onSuccess: async (saved) => {
        // The next save starts from these, even if asking for the event again fails.
        queryClient.setQueryData(
          orpc.event.get.queryKey({ input: { eventId } }),
          (shown) => shown && { ...shown, ...saved }
        );

        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: orpc.event.get.key({ input: { eventId } }),
          }),
          queryClient.invalidateQueries({ queryKey: orpc.event.list.key() }),
        ]);
      },
    })
  );

  const save = async (changed: Partial<EventSettings>) => {
    // Cleared so that screen readers hear of each save.
    setNews("");

    // Not called once this editor has gone, so a late answer cannot close another.
    await mutateAsync(
      { eventId, ...eventToSettings(event), ...changed },
      {
        onError: stay,
        onSuccess: () => {
          setNews("Saved");
          close(returnsFocus(causeRef.current) ? openerId : undefined);
        },
      }
    );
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
