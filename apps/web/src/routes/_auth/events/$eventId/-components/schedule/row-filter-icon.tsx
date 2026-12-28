import { ListIcon } from "lucide-react";

import { GUEST_STATUS_ICONS } from "./guest-status-icons";
import { RowFilter } from "./schedule-rows";

// The status badge's own icon, left uncoloured as every menu icon is.
export const RowFilterIcon = ({ filter }: { filter: RowFilter }) => {
  const Icon =
    filter === RowFilter.All ? ListIcon : GUEST_STATUS_ICONS[filter].icon;

  return <Icon aria-hidden="true" />;
};
