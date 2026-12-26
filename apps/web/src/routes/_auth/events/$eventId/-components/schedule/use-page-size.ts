import { useState } from "react";

import { PAGE_SIZE } from "./schedule-rows";

// How many guests a page holds. Only the wide table can choose: the phone's list always
// grows by the default, whatever the table was set to.
export const usePageSize = (wide: boolean) => {
  const [tableSize, setTableSize] = useState(PAGE_SIZE);

  return {
    change: setTableSize,
    size: wide ? tableSize : PAGE_SIZE,
  };
};
