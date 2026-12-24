import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { createContext, useContext } from "react";

import { createFormat } from "@/lib/format";

// Outside a provider, as on guest pages, everyone sees the defaults.
export const FormatContext = createContext(createFormat(DEFAULT_PREFERENCES));

export const useFormat = () => useContext(FormatContext);
