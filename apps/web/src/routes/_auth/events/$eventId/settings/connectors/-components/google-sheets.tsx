import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";
import { MemberRole } from "@bmc/models/event-member";
import { Button, buttonVariants } from "@bmc/ui/components/button";
import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLinkIcon, FileSpreadsheetIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { ConnectorCard, ConnectorState } from "./connector-card";
import { describeSheet, sheetUrl } from "./google-sheets-status";

const COULD_NOT_UNLINK =
  "We couldn't unlink the sheet. Check your connection and try again.";

const stateOf = (event: EventDetail): ConnectorState => {
  if (event.sheetAccountId === null) {
    return ConnectorState.NotConnected;
  }

  if (event.sheetBrokenAt !== null) {
    return ConnectorState.Broken;
  }

  if (event.spreadsheetId === null) {
    return ConnectorState.Pending;
  }

  return ConnectorState.Connected;
};

// Organisers only: the API refuses hosts, so they never see it.
export const GoogleSheets = ({ event }: { event: EventDetail }) => {
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const unlink = useMutation(
    orpc.event.unlinkSheet.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.get.key(),
        });
        toast.success("Sheet unlinked");
      },
      onError: (error) => {
        toast.error(errorMessage(error, COULD_NOT_UNLINK));
      },
    })
  );

  if (event.role !== MemberRole.Organiser) {
    return null;
  }

  const linked = event.sheetAccountId !== null;
  const needsConnecting = !linked || event.sheetBrokenAt !== null;
  const openable = linked && !needsConnecting && event.spreadsheetId !== null;

  // Google sends the organiser back to the sheet route, which links a new sheet or opens
  // Google's picker on theirs.
  const connect = async (pick: boolean) => {
    setOpening(true);
    const callback = new URL(
      `/events/${event.id}/settings/connectors/sheet`,
      window.location.origin
    );

    if (pick) {
      callback.searchParams.set("pick", "true");
    }

    await authClient.linkSocial({
      provider: AuthProvider.Google,
      scopes: [GOOGLE_SHEETS_SCOPE],
      callbackURL: callback.toString(),
      errorCallbackURL: `${window.location.origin}/events/${event.id}/settings/connectors`,
    });
  };

  const createSheet = () => connect(false);
  const chooseSheet = () => connect(true);
  const unlinkSheet = () => {
    unlink.mutate({ eventId: event.id });
  };

  return (
    <ConnectorCard
      actions={
        <>
          {needsConnecting ? (
            <>
              <Button disabled={opening} onClick={createSheet} type="button">
                Create new sheet
              </Button>
              <Button
                disabled={opening}
                onClick={chooseSheet}
                type="button"
                variant="outline"
              >
                Choose existing sheet
              </Button>
            </>
          ) : null}
          {openable && event.spreadsheetId !== null ? (
            <a
              className={cn(buttonVariants({ variant: "outline" }))}
              href={sheetUrl(event.spreadsheetId, event.sheetTabId)}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open sheet
              <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
            </a>
          ) : null}
        </>
      }
      description={describeSheet(event)}
      icon={FileSpreadsheetIcon}
      menu={
        linked ? (
          <>
            {needsConnecting ? null : (
              <DropdownMenuItem disabled={opening} onClick={chooseSheet}>
                Choose another sheet
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={unlink.isPending}
              onClick={unlinkSheet}
              variant="destructive"
            >
              {unlink.isPending ? "Unlinking…" : "Unlink sheet"}
            </DropdownMenuItem>
          </>
        ) : undefined
      }
      pendingLabel="Creating sheet"
      state={stateOf(event)}
      title="Google Sheets"
    />
  );
};
