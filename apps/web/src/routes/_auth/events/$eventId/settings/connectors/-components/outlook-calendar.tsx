import { AuthProvider, OUTLOOK_CALENDAR_SCOPE } from "@bmc/models/auth";
import { ConnectorKind } from "@bmc/models/connector";
import { MemberRole } from "@bmc/models/event-member";
import { Button, buttonVariants } from "@bmc/ui/components/button";
import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClockIcon, ExternalLinkIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { ConnectorRow, ConnectorState } from "./connector-row";

const COULD_NOT_DISCONNECT =
  "We couldn't disconnect Outlook Calendar. Check your connection and try again.";

const NOT_LINKED =
  "Put sent meetings on your Outlook calendar with a Teams link, and invite everyone on them. Teams links need a work or school account.";

const OUTLOOK_URL = "https://outlook.office.com/calendar/";

interface Linked {
  accountEmail: string | null;
  brokenAt: Date | null;
}

// Names the account, since another organiser may have linked theirs.
const describe = (linked: Linked | undefined): string => {
  if (linked === undefined) {
    return NOT_LINKED;
  }

  const account = linked.accountEmail ?? "the linked Microsoft account";

  if (linked.brokenAt !== null) {
    return `Microsoft stopped accepting ${account}, so meetings are not reaching its calendar. Reconnect to bring them up to date.`;
  }

  if (linked.accountEmail === null) {
    return "Connected. Sent meetings go on the linked Outlook calendar with a Teams link, and everyone on them is invited.";
  }

  return `Connected to ${linked.accountEmail}. Sent meetings go on that calendar with a Teams link, and everyone on them is invited.`;
};

const stateOf = (linked: Linked | undefined): ConnectorState => {
  if (linked === undefined) {
    return ConnectorState.NotConnected;
  }

  if (linked.brokenAt !== null) {
    return ConnectorState.Broken;
  }

  return ConnectorState.Connected;
};

const connectText = (state: { broken: boolean; opening: boolean }): string => {
  if (state.opening) {
    return "Opening Microsoft…";
  }

  if (state.broken) {
    return "Reconnect";
  }

  return "Connect Outlook Calendar";
};

// Organisers only: the API refuses hosts, so they never see it.
export const OutlookCalendar = ({ event }: { event: EventDetail }) => {
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const organiser = event.role === MemberRole.Organiser;
  const { data: connections } = useQuery({
    ...orpc.connection.list.queryOptions({ input: { eventId: event.id } }),
    enabled: organiser,
  });
  const unlink = useMutation(
    orpc.connection.unlink.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.connection.list.key(),
        });
        toast.success("Outlook Calendar disconnected");
      },
      onError: (error) => {
        toast.error(errorMessage(error, COULD_NOT_DISCONNECT));
      },
    })
  );

  if (!organiser) {
    return null;
  }

  const linked = connections?.find(
    ({ kind }) => kind === ConnectorKind.OutlookCalendar
  );
  const broken = linked !== undefined && linked.brokenAt !== null;
  const needsConnecting = linked === undefined || broken;
  const connectLabel = connectText({ broken, opening });

  // Microsoft sends the organiser back to the outlook route, which links the event.
  const connect = async () => {
    setOpening(true);
    await authClient.linkSocial({
      provider: AuthProvider.Microsoft,
      scopes: [OUTLOOK_CALENDAR_SCOPE],
      callbackURL: `${window.location.origin}/events/${event.id}/settings/connectors/outlook`,
      errorCallbackURL: `${window.location.origin}/events/${event.id}/settings/connectors`,
    });
  };

  const disconnect = () => {
    unlink.mutate({ eventId: event.id, kind: ConnectorKind.OutlookCalendar });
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
            href={OUTLOOK_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            Open calendar
            <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
          </a>
        )
      }
      description={describe(linked)}
      icon={CalendarClockIcon}
      menu={
        linked === undefined ? undefined : (
          <DropdownMenuItem
            disabled={unlink.isPending}
            onClick={disconnect}
            variant="destructive"
          >
            {unlink.isPending ? "Disconnecting…" : "Disconnect"}
          </DropdownMenuItem>
        )
      }
      state={stateOf(linked)}
      title="Outlook Calendar"
    />
  );
};
