import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";
import { MemberRole } from "@bmc/models/event-member";
import { Button, buttonVariants } from "@bmc/ui/components/button";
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
import { describeSheet, sheetUrl } from "./google-sheets-status";

const COULD_NOT_UNLINK =
  "We couldn't unlink the sheet. Check your connection and try again.";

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
    <Item variant="outline">
      <ItemContent className="basis-full sm:basis-0">
        <ItemTitle>Google Sheets</ItemTitle>
        <ItemDescription className="line-clamp-none">
          {describeSheet(event)}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="flex-wrap">
        {needsConnecting ? (
          <>
            <Button
              disabled={opening}
              onClick={createSheet}
              type="button"
              variant="outline"
            >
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
            className={buttonVariants({ variant: "outline" })}
            href={sheetUrl(event.spreadsheetId, event.sheetTabId)}
            rel="noopener noreferrer"
            target="_blank"
          >
            Open sheet
          </a>
        ) : null}
        {needsConnecting ? null : (
          <Button
            disabled={opening}
            onClick={chooseSheet}
            type="button"
            variant="outline"
          >
            Choose another sheet
          </Button>
        )}
        {linked ? (
          <Button
            disabled={unlink.isPending}
            onClick={unlinkSheet}
            type="button"
            variant="outline"
          >
            {unlink.isPending ? "Unlinking…" : "Unlink sheet"}
          </Button>
        ) : null}
      </ItemActions>
    </Item>
  );
};
