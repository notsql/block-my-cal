import type { EventSettings } from "@bmc/models/event";
import {
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { eventToSettings } from "../settings/-components/event-to-settings";
import type { EventDetail } from "./event-detail";

const savingKey = (eventId: string) => ["event", "settings", eventId];

// Saves some of an event's settings where they are shown, away from the settings pages.
export const useUpdateSettings = ({ id: eventId }: EventDetail) => {
  const queryClient = useQueryClient();

  return useMutation(
    orpc.event.update.mutationOptions({
      mutationKey: savingKey(eventId),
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
};

// What to send to change some settings, with every other one as it is.
export const changedSettings = (
  event: EventDetail,
  changed: Partial<EventSettings>
) => ({ eventId: event.id, ...eventToSettings(event), ...changed });

// The settings now being saved, whoever asked: even if what asked has closed since.
export const useSettingsBeingSaved = ({
  id: eventId,
}: EventDetail): EventSettings | undefined =>
  useMutationState({
    filters: { mutationKey: savingKey(eventId), status: "pending" },
    select: ({ state }) => state.variables as EventSettings,
  }).at(-1);
