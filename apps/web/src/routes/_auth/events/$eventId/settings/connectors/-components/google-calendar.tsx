import { AuthProvider, GOOGLE_CALENDAR_SCOPE } from "@bmc/models/auth";
import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";

const COULD_NOT_DISCONNECT =
  "We couldn't disconnect Google Calendar. Check your connection and try again.";

const NOT_LINKED =
  "Put sent meetings on your Google Calendar with a Meet link, and invite everyone on them.";

// Names the account, since another organiser may have linked theirs.
const describe = (event: EventDetail): string => {
  if (event.calendarAccountId === null) {
    return NOT_LINKED;
  }

  const account = event.calendarEmail ?? "the linked Google account";

  if (event.calendarBrokenAt !== null) {
    return `Google stopped accepting ${account}, so meetings are not reaching its calendar. Reconnect to bring them up to date.`;
  }

  if (event.calendarEmail === null) {
    return "Connected. Sent meetings go on the linked Google Calendar with a Meet link, and everyone on them is invited.";
  }

  return `Connected to ${event.calendarEmail}. Sent meetings go on that calendar with a Meet link, and everyone on them is invited.`;
};

const connectText = (state: { broken: boolean; opening: boolean }): string => {
  if (state.opening) {
    return "Opening Google…";
  }

  if (state.broken) {
    return "Reconnect";
  }

  return "Connect Google Calendar";
};

// Organisers only: the API refuses hosts, so they never see it.
export const GoogleCalendar = ({ event }: { event: EventDetail }) => {
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const unlink = useMutation(
    orpc.event.unlinkCalendar.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.get.key(),
        });
        toast.success("Google Calendar disconnected");
      },
      onError: (error) => {
        toast.error(errorMessage(error, COULD_NOT_DISCONNECT));
      },
    })
  );

  if (event.role !== MemberRole.Organiser) {
    return null;
  }

  const linked = event.calendarAccountId !== null;
  const broken = linked && event.calendarBrokenAt !== null;
  const needsConnecting = !linked || broken;
  const connectLabel = connectText({ broken, opening });

  // Google sends the organiser back to the calendar route, which links the event.
  const connect = async () => {
    setOpening(true);
    await authClient.linkSocial({
      provider: AuthProvider.Google,
      scopes: [GOOGLE_CALENDAR_SCOPE],
      callbackURL: `${window.location.origin}/events/${event.id}/settings/connectors/calendar`,
      errorCallbackURL: `${window.location.origin}/events/${event.id}/settings/connectors`,
    });
  };

  const disconnect = () => {
    unlink.mutate({ eventId: event.id });
  };

  return (
    <Item variant="outline">
      <ItemContent className="basis-full sm:basis-0">
        <ItemTitle>Google Calendar</ItemTitle>
        <ItemDescription className="line-clamp-none">
          {describe(event)}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        {needsConnecting ? (
          <Button
            disabled={opening}
            onClick={connect}
            type="button"
            variant="outline"
          >
            {connectLabel}
          </Button>
        ) : null}
        {linked ? (
          <Button
            disabled={unlink.isPending}
            onClick={disconnect}
            type="button"
            variant="outline"
          >
            {unlink.isPending ? "Disconnecting…" : "Disconnect"}
          </Button>
        ) : null}
      </ItemActions>
    </Item>
  );
};
