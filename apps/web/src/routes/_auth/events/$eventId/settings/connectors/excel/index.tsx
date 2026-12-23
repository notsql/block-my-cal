import { AuthProvider, MICROSOFT_EXCEL_SCOPE } from "@bmc/models/auth";
import { ConnectorKind } from "@bmc/models/connector";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";

import { errorMessage } from "@/lib/error-message";
import { oneDriveSignInUrl } from "@/lib/onedrive-sign-in";
import { scopedToken } from "@/lib/scoped-token";
import { client } from "@/utils/orpc";

const COULD_NOT_CONNECT =
  "We couldn't connect Microsoft Excel. Try connecting it again.";

// The picker's sign-in, or null once the organiser has been told it cannot be opened.
const pickerSignIn = async (eventId: string): Promise<string | null> => {
  try {
    const [graphToken, { clientId, loginHint }] = await Promise.all([
      scopedToken({
        provider: AuthProvider.Microsoft,
        scope: MICROSOFT_EXCEL_SCOPE,
      }),
      client.connection.microsoftPicker({ eventId }),
    ]);

    if (graphToken === null) {
      throw new Error(COULD_NOT_CONNECT);
    }

    return await oneDriveSignInUrl({
      clientId,
      eventId,
      graphToken,
      loginHint,
    });
  } catch (error) {
    toast.error(errorMessage(error, COULD_NOT_CONNECT));
    return null;
  }
};

const linkNewWorkbook = async (eventId: string): Promise<void> => {
  try {
    await client.connection.link({
      eventId,
      kind: ConnectorKind.MicrosoftExcel,
    });
    toast.success("Microsoft Excel connected");
  } catch (error) {
    toast.error(errorMessage(error, COULD_NOT_CONNECT));
  }
};

// Where Microsoft sends an organiser back once they grant access to their files. To choose one
// of their workbooks they go on to OneDrive's own sign-in; for a new one it links the event.
// Failing either, it returns to the event's connectors.
export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/connectors/excel/"
)({
  ssr: false,
  validateSearch: z.object({
    pick: z.boolean().optional().catch(undefined),
  }),
  beforeLoad: async ({ params: { eventId }, search }) => {
    if (search.pick) {
      const href = await pickerSignIn(eventId);

      if (href !== null) {
        throw redirect({ href });
      }
    } else {
      await linkNewWorkbook(eventId);
    }

    throw redirect({
      to: "/events/$eventId/settings/connectors",
      params: { eventId },
      replace: true,
    });
  },
});
