import { Button } from "@bmc/ui/components/button";
import { SearchXIcon } from "lucide-react";

import { ScheduleEmpty } from "./schedule-empty";

// In place of the guests, in either view, when the search and status hide them all.
export const NoMatches = ({ onClear }: { onClear: () => void }) => (
  <ScheduleEmpty
    action={
      <Button onClick={onClear} variant="outline">
        Clear filters
      </Button>
    }
    hint="Try another name, email or status."
    icon={SearchXIcon}
    title="No guests match"
  />
);
