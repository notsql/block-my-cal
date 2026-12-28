import type { EventDetail } from "../../../-components/event-detail";
import { SettingsCard } from "../../-components/settings-card";
import { SettingsHeader } from "../../-components/settings-header";
import { WorkbookDialog } from "../excel/-components/workbook-dialog";
import { GoogleCalendar } from "./google-calendar";
import { GoogleSheets } from "./google-sheets";
import { MicrosoftExcel } from "./microsoft-excel";
import { OutlookCalendar } from "./outlook-calendar";
import { VideoCalls } from "./video-calls";

export const ConnectorsSection = ({ event }: { event: EventDetail }) => (
  <div className="flex flex-col gap-6 md:gap-0">
    <section aria-labelledby="connectors-heading">
      <SettingsCard>
        <SettingsHeader
          description="Services this event works with once you connect them. If you connect both calendars, the first one sends the invites."
          eventId={event.id}
          id="connectors-heading"
          title="Connectors"
        />
        <ul aria-label="Connectors" className="flex flex-col border-t">
          <GoogleCalendar event={event} />
          <OutlookCalendar event={event} />
          <GoogleSheets event={event} />
          <MicrosoftExcel event={event} />
        </ul>
      </SettingsCard>
    </section>
    <VideoCalls event={event} />
    <WorkbookDialog eventId={event.id} />
  </div>
);
