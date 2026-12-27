import { ConnectorKind } from "@bmc/models/connector";
import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { pickerToken } from "./picker-token";
import { SheetPicker } from "./sheet-picker";

const COULD_NOT_CONNECT =
  "We couldn't connect that sheet. Try choosing it again.";

// Shown while Google's picker is open over it, and while the picked sheet is linked.
export const PickSheet = ({ eventId }: { eventId: string }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const token = useQuery({
    queryKey: ["sheet-picker-token", eventId],
    queryFn: pickerToken,
    gcTime: 0,
    staleTime: 0,
  });

  const back = useCallback(async () => {
    await navigate({
      to: "/events/$eventId/settings/connectors",
      params: { eventId },
      replace: true,
    });
  }, [eventId, navigate]);

  const link = useMutation(
    orpc.connection.link.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.connection.list.key(),
        });
        toast.success("Google Sheets connected");
        await back();
      },
      onError: async (error) => {
        toast.error(errorMessage(error, COULD_NOT_CONNECT));
        await back();
      },
    })
  );

  const picked = useCallback(
    (spreadsheetId: string) => {
      link.mutate({
        eventId,
        kind: ConnectorKind.GoogleSheets,
        spreadsheetId,
      });
    },
    [eventId, link.mutate]
  );

  const cancelled = useCallback(() => {
    back().catch(() => undefined);
  }, [back]);

  if (token.isPending || link.isPending) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Spinner />
        {link.isPending ? "Connecting the sheet…" : "Opening Google Drive…"}
      </div>
    );
  }

  if (!token.data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm">
          We couldn't open Google Drive. Connect Google Sheets again to choose a
          sheet.
        </p>
        <Button onClick={cancelled} type="button" variant="outline">
          Back to connectors
        </Button>
      </div>
    );
  }

  return (
    <>
      <p className="text-muted-foreground text-sm">
        Choose a spreadsheet in the Google window. Meetings go on a new tab, so
        the rest of the sheet stays as it is.
      </p>
      <SheetPicker onCancel={cancelled} onPicked={picked} token={token.data} />
    </>
  );
};
