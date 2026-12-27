import { DrivePicker } from "@/components/drive-picker/drive-picker";

const SPREADSHEET_TYPE = "application/vnd.google-apps.spreadsheet";

export const SheetPicker = ({
  onCancel,
  onPicked,
  token,
}: {
  onCancel: () => void;
  onPicked: (spreadsheetId: string) => void;
  token: string;
}) => (
  <DrivePicker
    mimeType={SPREADSHEET_TYPE}
    onCancel={onCancel}
    onPicked={onPicked}
    title="Choose a sheet for this event's meetings"
    token={token}
  />
);
