import type { EventDetail } from "../../../-components/event-detail";
import { SettingsBack } from "../../-components/settings-back";
import { WorkbookDialog } from "../excel/-components/workbook-dialog";
import { GoogleCalendar } from "./google-calendar";
import { GoogleSheets } from "./google-sheets";
import { MicrosoftExcel } from "./microsoft-excel";
import { OutlookCalendar } from "./outlook-calendar";
import { VideoCalls } from "./video-calls";

export const ConnectorsSection = ({ event }: { event: EventDetail }) => (
  <div className="flex flex-col gap-10">
    <section
      aria-labelledby="connectors-heading"
      className="flex flex-col gap-4"
    >
      <SettingsBack eventId={event.id} />
      <div className="flex flex-col gap-1">
        <h2
          className="text-2xl font-semibold tracking-tight"
          id="connectors-heading"
        >
          Connectors
        </h2>
        <p className="text-muted-foreground text-sm">
          Services this event works with once you connect them. If you connect
          both calendars, the first one sends the invites.
        </p>
      </div>
      <ul
        aria-label="Connectors"
        className="-mx-5 flex flex-col border-y md:mx-0 md:gap-3 md:border-0"
      >
        <GoogleCalendar event={event} />
        <OutlookCalendar event={event} />
        <GoogleSheets event={event} />
        <MicrosoftExcel event={event} />
      </ul>
    </section>
    <VideoCalls event={event} />
    <WorkbookDialog eventId={event.id} />
  </div>
);
