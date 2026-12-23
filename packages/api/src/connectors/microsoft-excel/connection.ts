import type { Database } from "@bmc/db";
import type { ExcelSettings } from "@bmc/models/connector";
import { ConnectorKind, connectors } from "@bmc/models/connector";

import type { Connection } from "../../services/connection.service";
import {
  findConnectionRow,
  setConnectionSettings,
} from "../../services/connection.service";

export const findExcelConnection = async (
  db: Database,
  eventId: string
): Promise<Connection<ExcelSettings> | undefined> => {
  const found = await findConnectionRow(
    db,
    eventId,
    ConnectorKind.MicrosoftExcel
  );

  if (!found) {
    return;
  }

  return {
    ...found,
    settings: connectors[ConnectorKind.MicrosoftExcel].settings.parse(
      found.settings
    ),
  };
};

// As for a sheet: the workbook the sync created, or its tab in a picked one.
export const setExcelSettings = async (
  db: Database,
  connectionId: string,
  settings: ExcelSettings
): Promise<void> => {
  await setConnectionSettings(
    db,
    connectionId,
    connectors[ConnectorKind.MicrosoftExcel].settings.parse(settings)
  );
};
