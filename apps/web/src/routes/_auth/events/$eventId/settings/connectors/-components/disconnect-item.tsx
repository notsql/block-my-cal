import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { UnplugIcon } from "lucide-react";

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
    <UnplugIcon aria-hidden="true" />
    {disconnecting ? "Disconnecting…" : "Disconnect"}
  </DropdownMenuItem>
);
