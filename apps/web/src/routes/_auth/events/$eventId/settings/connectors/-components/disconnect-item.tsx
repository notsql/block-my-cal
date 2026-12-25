import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";

export const DisconnectItem = ({
  disconnecting,
  onDisconnect,
}: {
  disconnecting: boolean;
  onDisconnect: () => void;
}) => (
  <DropdownMenuItem
    disabled={disconnecting}
    onClick={onDisconnect}
    variant="destructive"
  >
    {disconnecting ? "Disconnecting…" : "Disconnect"}
  </DropdownMenuItem>
);
