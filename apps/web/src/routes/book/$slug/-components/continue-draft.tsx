import { buttonVariants } from "@bmc/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@bmc/ui/components/collapsible";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";

import { DraftFinder } from "./draft-finder";
import type { EmailCode } from "./use-email-code";

// The way back to what was saved for later, on any device.
export const ContinueDraft = ({
  email,
  emailCode,
  error,
  onError,
}: {
  // The one typed in the booking's own field, to start from.
  email: string;
  emailCode: EmailCode;
  error: string | null;
  onError: (message: string | null) => void;
}) => (
  <Collapsible>
    <CollapsibleTrigger
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "group text-muted-foreground -ml-2.5"
      )}
      type="button"
    >
      Continue a saved draft
      <ChevronDownIcon
        aria-hidden="true"
        className="transition-transform group-data-panel-open:rotate-180"
      />
    </CollapsibleTrigger>
    <CollapsibleContent className="flex flex-col gap-4 pt-3">
      <DraftFinder
        email={email}
        emailCode={emailCode}
        error={error}
        onError={onError}
      />
    </CollapsibleContent>
  </Collapsible>
);
