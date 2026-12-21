import type { EventDetail } from "../../../-components/event-detail";
import { SettingsBack } from "../../-components/settings-back";
import { GoogleCalendar } from "./google-calendar";
import { GoogleSheets } from "./google-sheets";

export const ConnectorsSection = ({ event }: { event: EventDetail }) => (
  <section aria-labelledby="connectors-heading" className="flex flex-col gap-4">
    <SettingsBack eventId={event.id} />
    <div className="flex flex-col gap-1">
      <h2 className="text-lg font-semibold" id="connectors-heading">
        Connectors
      </h2>
      <p className="text-muted-foreground text-sm">
        Services this event works with once you connect them.
      </p>
    </div>
    <ul aria-label="Connectors" className="grid gap-4 lg:grid-cols-2">
      <GoogleCalendar event={event} />
      <GoogleSheets event={event} />
    </ul>
  </section>
);
