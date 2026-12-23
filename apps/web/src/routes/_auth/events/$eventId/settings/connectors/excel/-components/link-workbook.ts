import { AuthProvider, MICROSOFT_EXCEL_SCOPE } from "@bmc/models/auth";
import { ConnectorKind } from "@bmc/models/connector";

import { scopedToken } from "@/lib/scoped-token";
import { client } from "@/utils/orpc";

const ITEMS_URL = "https://graph.microsoft.com/v1.0/me/drive/items";

// The sync writes through the connected account, so first check that account has the file: the
// picker may have been signed in as someone else, or shown a file another person shared.
export const linkWorkbook = async (
  eventId: string,
  workbookId: string
): Promise<void> => {
  const token = await scopedToken({
    provider: AuthProvider.Microsoft,
    scope: MICROSOFT_EXCEL_SCOPE,
  });
  const found = await fetch(
    `${ITEMS_URL}/${encodeURIComponent(workbookId)}?$select=id`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (found.status === 404) {
    throw new Error(
      "That workbook isn't in the OneDrive you connected. Choose one of your own."
    );
  }

  if (!found.ok) {
    throw new Error("We couldn't read that workbook. Try choosing it again.");
  }

  await client.connection.link({
    eventId,
    kind: ConnectorKind.MicrosoftExcel,
    workbookId,
  });
};
