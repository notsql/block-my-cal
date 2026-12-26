import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { createContext, useContext } from "react";

import { createFormat } from "@/lib/format";

// What guests see, whatever the organiser chose for their own screens.
export const GUEST_FORMAT = createFormat(DEFAULT_PREFERENCES);

// Outside a provider, as on guest pages, everyone sees the defaults.
export const FormatContext = createContext(GUEST_FORMAT);

export const useFormat = () => useContext(FormatContext);
