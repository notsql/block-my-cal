import { TabsList, TabsTrigger } from "@bmc/ui/components/tabs";

import { AvailabilityView } from "./availability-view";

export const AvailabilityTabs = () => (
  <TabsList aria-label="Whose availability" className="max-sm:w-full">
    <TabsTrigger value={AvailabilityView.Own}>Your availability</TabsTrigger>
    <TabsTrigger value={AvailabilityView.Members}>Other members</TabsTrigger>
  </TabsList>
);
