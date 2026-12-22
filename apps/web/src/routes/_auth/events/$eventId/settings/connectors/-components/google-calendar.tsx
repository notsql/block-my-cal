import { AuthProvider, GOOGLE_CALENDAR_SCOPE } from "@bmc/models/auth";
import { MemberRole } from "@bmc/models/event-member";
import { Button, buttonVariants } from "@bmc/ui/components/button";
import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDaysIcon, ExternalLinkIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { ConnectorRow, ConnectorState } from "./connector-row";

const COULD_NOT_DISCONNECT =
  "We couldn't disconnect Google Calendar. Check your connection and try again.";

const NOT_LINKED =
  "Put sent meetings on your Google Calendar and invite everyone on them.";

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
    return "Connected. Sent meetings go on the linked Google Calendar.";
  }

  return `Connected to ${event.calendarEmail}. Sent meetings go on that calendar.`;
};

// Opens Google Calendar signed in as the linked account, which may not be the browser's first.
const calendarUrl = (email: string | null): string => {
  const url = new URL("https://calendar.google.com/calendar/r");

  if (email !== null) {
    url.searchParams.set("authuser", email);
  }

  return url.toString();
};

const stateOf = (event: EventDetail): ConnectorState => {
  if (event.calendarAccountId === null) {
    return ConnectorState.NotConnected;
  }

  if (event.calendarBrokenAt !== null) {
    return ConnectorState.Broken;
  }

  return ConnectorState.Connected;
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
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: orpc.event.get.key() }),
          queryClient.invalidateQueries({
            queryKey: orpc.connection.list.key(),
          }),
        ]);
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
    <ConnectorRow
      actions={
        needsConnecting ? (
          <Button disabled={opening} onClick={connect} type="button">
            {connectLabel}
          </Button>
        ) : (
          <a
            className={cn(buttonVariants({ variant: "outline" }))}
            href={calendarUrl(event.calendarEmail)}
            rel="noopener noreferrer"
            target="_blank"
          >
            Open calendar
            <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
          </a>
        )
      }
      description={describe(event)}
      icon={CalendarDaysIcon}
      menu={
        linked ? (
          <DropdownMenuItem
            disabled={unlink.isPending}
            onClick={disconnect}
            variant="destructive"
          >
            {unlink.isPending ? "Disconnecting…" : "Disconnect"}
          </DropdownMenuItem>
        ) : undefined
      }
      state={stateOf(event)}
      title="Google Calendar"
    />
  );
};
