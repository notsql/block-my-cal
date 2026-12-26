import { Card } from "@bmc/ui/components/card";
import type { ReactNode } from "react";

// A block of the form: a card whose rows are split by hairlines. On a phone it runs edge to
// edge, with no box around it.
export const FormCard = ({ children }: { children: ReactNode }) => (
  <Card className="gap-0 py-0 max-md:-mx-5 max-md:rounded-none max-md:border-y max-md:shadow-none max-md:ring-0 sm:max-md:-mx-8">
    {children}
  </Card>
);
