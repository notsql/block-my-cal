import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@bmc/ui/components/empty";

import { HomeLink } from "@/components/home-link";

// Drawn inside whatever layout matched, so a bad link keeps its header and frame.
export const NotFound = () => (
  <Empty className="py-16">
    <EmptyHeader>
      <EmptyTitle>
        <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      </EmptyTitle>
      <EmptyDescription className="text-pretty">
        Check the link you followed. If it came from an email, the newest one
        has the right link.
      </EmptyDescription>
    </EmptyHeader>
    <EmptyContent className="max-w-xs">
      <HomeLink variant="outline" />
    </EmptyContent>
  </Empty>
);
