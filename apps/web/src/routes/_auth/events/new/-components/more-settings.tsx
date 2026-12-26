import { buttonVariants } from "@bmc/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@bmc/ui/components/collapsible";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

export const MoreSettings = ({ children }: { children: ReactNode }) => (
  <Collapsible className="-mx-5 border-t px-5 pt-4 sm:-mx-8 sm:px-8 md:mx-0 md:px-0">
    <CollapsibleTrigger
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "group -ml-2.5 h-9 px-2.5 text-sm"
      )}
    >
      More settings
      <ChevronDownIcon
        aria-hidden="true"
        className="text-muted-foreground transition-transform group-data-panel-open:rotate-180"
      />
    </CollapsibleTrigger>
    <CollapsibleContent className="flex flex-col gap-6 pt-4">
      {children}
    </CollapsibleContent>
  </Collapsible>
);
