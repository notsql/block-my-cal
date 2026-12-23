import type { Database } from "@bmc/db";
import type { SheetsSettings } from "@bmc/models/connector";
import { ConnectorKind, connectors } from "@bmc/models/connector";

import type { Connection } from "../../services/connection.service";
import {
  findConnectionRow,
  setConnectionSettings,
} from "../../services/connection.service";

export const findSheetsConnection = async (
  db: Database,
  eventId: string
): Promise<Connection<SheetsSettings> | undefined> => {
  const found = await findConnectionRow(
    db,
    eventId,
    ConnectorKind.GoogleSheets
  );

  if (!found) {
    return;
  }

  return {
    ...found,
    settings: connectors[ConnectorKind.GoogleSheets].settings.parse(
      found.settings
    ),
  };
};

// Where the sync put the meetings: the sheet it created, or its tab in a picked one.
export const setSheetsSettings = async (
  db: Database,
  connectionId: string,
  settings: SheetsSettings
): Promise<void> => {
  await setConnectionSettings(
    db,
    connectionId,
    connectors[ConnectorKind.GoogleSheets].settings.parse(settings)
  );
};
