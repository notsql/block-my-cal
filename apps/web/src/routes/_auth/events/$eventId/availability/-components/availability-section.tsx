import { Tabs, TabsContent } from "@bmc/ui/components/tabs";

import type { EventDetail } from "../../-components/event-detail";
import type { Member } from "../../-components/people-types";
import { AvailabilityEditor } from "./availability-editor";
import { AvailabilityHeading } from "./availability-heading";
import { AvailabilitySheet } from "./availability-sheet";
import { AvailabilityTabs } from "./availability-tabs";
import { AvailabilityView, isAvailabilityView } from "./availability-view";
import { OtherMembers } from "./other-members";

export const AvailabilitySection = ({
  event,
  memberId,
  onOtherChange,
  onViewChange,
  otherId,
  others,
  view,
}: {
  event: EventDetail;
  // The viewer's own.
  memberId: string;
  onOtherChange: (memberId: string) => void;
  onViewChange: (view: AvailabilityView) => void;
  // Which of the others was asked for, if any.
  otherId: string | undefined;
  others: Member[];
  view: AvailabilityView;
}) => {
  const handleViewChange = (picked: unknown) => {
    if (!isAvailabilityView(picked)) {
      return;
    }

    onViewChange(picked);
  };

  return (
    <section
      aria-labelledby="availability-heading"
      // A phone starts the tabs right under the event bar.
      className="flex flex-1 flex-col max-sm:-mt-6"
    >
      <Tabs
        className="flex-1 gap-0"
        onValueChange={handleViewChange}
        value={view}
      >
        <AvailabilitySheet
          heading={
            <AvailabilityHeading id="availability-heading" view={view} />
          }
          tabs={<AvailabilityTabs />}
        >
          <TabsContent className="flex flex-col" value={AvailabilityView.Own}>
            <AvailabilityEditor
              event={event}
              isFlat
              label="Your availability"
              owner={{ memberId }}
              underHeading
            />
          </TabsContent>
          <TabsContent
            className="flex flex-col"
            value={AvailabilityView.Members}
          >
            <OtherMembers
              event={event}
              memberId={otherId}
              members={others}
              onMemberChange={onOtherChange}
            />
          </TabsContent>
        </AvailabilitySheet>
      </Tabs>
    </section>
  );
};
