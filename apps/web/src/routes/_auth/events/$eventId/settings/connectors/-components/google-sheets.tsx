import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";
import { ConnectorKind } from "@bmc/models/connector";
import { MemberRole } from "@bmc/models/event-member";
import { buttonVariants } from "@bmc/ui/components/button";
import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { cn } from "@bmc/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLinkIcon,
  FileSpreadsheetIcon,
  PlusIcon,
  UnlinkIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { ConnectMenu } from "./connect-menu";
import { ConnectorRow } from "./connector-row";
import { ConnectorRowLoading } from "./connector-row-loading";
import { describeSheet, sheetUrl, stateOfSheet } from "./google-sheets-status";

const COULD_NOT_UNLINK =
  "We couldn't unlink the sheet. Check your connection and try again.";

// Organisers only: the API refuses hosts, so they never see it.
export const GoogleSheets = ({ event }: { event: EventDetail }) => {
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const organiser = event.role === MemberRole.Organiser;
  const { data: connections, isFetched } = useQuery({
    ...orpc.connection.list.queryOptions({ input: { eventId: event.id } }),
    enabled: organiser,
  });
  const unlink = useMutation(
    orpc.connection.unlink.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.connection.list.key(),
        });
        toast.success("Sheet unlinked");
      },
      onError: (error) => {
        toast.error(errorMessage(error, COULD_NOT_UNLINK));
      },
    })
  );

  if (!organiser) {
    return null;
  }

  // A failed load counts as fetched, so the row still offers to connect.
  if (!isFetched) {
    return <ConnectorRowLoading kind={ConnectorKind.GoogleSheets} />;
  }

  const linked = connections?.find(
    (connection) => connection.kind === ConnectorKind.GoogleSheets
  );
  const broken = linked !== undefined && linked.brokenAt !== null;
  const needsConnecting = linked === undefined || broken;
  const url = needsConnecting ? null : sheetUrl(linked.settings);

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
    unlink.mutate({ eventId: event.id, kind: ConnectorKind.GoogleSheets });
  };

  return (
    <ConnectorRow
      actions={
        <>
          {needsConnecting ? (
            <ConnectMenu
              broken={broken}
              kind={ConnectorKind.GoogleSheets}
              opening={opening}
            >
              <DropdownMenuItem onClick={createSheet}>
                <PlusIcon aria-hidden="true" />
                Create new sheet
              </DropdownMenuItem>
              <DropdownMenuItem onClick={chooseSheet}>
                <FileSpreadsheetIcon aria-hidden="true" />
                Choose existing sheet
              </DropdownMenuItem>
            </ConnectMenu>
          ) : null}
          {url === null ? null : (
            <a
              className={cn(buttonVariants({ variant: "outline" }))}
              href={url}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open sheet
              <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
            </a>
          )}
        </>
      }
      description={describeSheet(linked)}
      kind={ConnectorKind.GoogleSheets}
      menu={
        linked === undefined ? undefined : (
          <>
            {needsConnecting ? null : (
              <DropdownMenuItem disabled={opening} onClick={chooseSheet}>
                <FileSpreadsheetIcon aria-hidden="true" />
                Choose another sheet
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={unlink.isPending}
              onClick={unlinkSheet}
              variant="destructive"
            >
              <UnlinkIcon aria-hidden="true" />
              {unlink.isPending ? "Unlinking…" : "Unlink sheet"}
            </DropdownMenuItem>
          </>
        )
      }
      pendingLabel="Creating sheet"
      state={stateOfSheet(linked)}
    />
  );
};
