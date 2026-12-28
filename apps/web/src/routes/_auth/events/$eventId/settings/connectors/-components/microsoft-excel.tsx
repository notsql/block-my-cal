import { AuthProvider, MICROSOFT_EXCEL_SCOPE } from "@bmc/models/auth";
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
import { describeWorkbook, stateOfWorkbook } from "./microsoft-excel-status";

const COULD_NOT_UNLINK =
  "We couldn't unlink the workbook. Check your connection and try again.";

// Organisers only: the API refuses hosts, so they never see it.
export const MicrosoftExcel = ({ event }: { event: EventDetail }) => {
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
        toast.success("Workbook unlinked");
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
    return <ConnectorRowLoading kind={ConnectorKind.MicrosoftExcel} />;
  }

  const linked = connections?.find(
    (connection) => connection.kind === ConnectorKind.MicrosoftExcel
  );
  const broken = linked !== undefined && linked.brokenAt !== null;
  const needsConnecting = linked === undefined || broken;
  const webUrl = needsConnecting ? null : linked.settings.webUrl;

  // Microsoft sends the organiser back to the excel route, which links a new workbook or lists
  // theirs to choose from.
  const connect = async (pick: boolean) => {
    setOpening(true);
    const callback = new URL(
      `/events/${event.id}/settings/connectors/excel`,
      window.location.origin
    );

    if (pick) {
      callback.searchParams.set("pick", "true");
    }

    await authClient.linkSocial({
      provider: AuthProvider.Microsoft,
      scopes: [MICROSOFT_EXCEL_SCOPE],
      callbackURL: callback.toString(),
      errorCallbackURL: `${window.location.origin}/events/${event.id}/settings/connectors`,
    });
  };

  const createWorkbook = () => connect(false);
  const chooseWorkbook = () => connect(true);
  const unlinkWorkbook = () => {
    unlink.mutate({ eventId: event.id, kind: ConnectorKind.MicrosoftExcel });
  };

  return (
    <ConnectorRow
      actions={
        <>
          {needsConnecting ? (
            <ConnectMenu
              broken={broken}
              kind={ConnectorKind.MicrosoftExcel}
              opening={opening}
            >
              <DropdownMenuItem onClick={createWorkbook}>
                <PlusIcon aria-hidden="true" />
                Create new workbook
              </DropdownMenuItem>
              <DropdownMenuItem onClick={chooseWorkbook}>
                <FileSpreadsheetIcon aria-hidden="true" />
                Choose existing workbook
              </DropdownMenuItem>
            </ConnectMenu>
          ) : null}
          {webUrl === null ? null : (
            <a
              className={cn(buttonVariants({ variant: "outline" }))}
              href={webUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open workbook
              <ExternalLinkIcon aria-hidden="true" data-icon="inline-end" />
            </a>
          )}
        </>
      }
      description={describeWorkbook(linked)}
      kind={ConnectorKind.MicrosoftExcel}
      menu={
        linked === undefined ? undefined : (
          <>
            {needsConnecting ? null : (
              <DropdownMenuItem disabled={opening} onClick={chooseWorkbook}>
                <FileSpreadsheetIcon aria-hidden="true" />
                Choose another workbook
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={unlink.isPending}
              onClick={unlinkWorkbook}
              variant="destructive"
            >
              <UnlinkIcon aria-hidden="true" />
              {unlink.isPending ? "Unlinking…" : "Unlink workbook"}
            </DropdownMenuItem>
          </>
        )
      }
      pendingLabel="Setting up workbook"
      state={stateOfWorkbook(linked)}
    />
  );
};
