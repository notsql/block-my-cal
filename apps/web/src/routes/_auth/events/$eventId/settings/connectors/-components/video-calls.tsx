import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { SettingsCard } from "../../-components/settings-card";
import { InPersonVideo } from "./in-person-video";
import { VideoCallsForm } from "./video-calls-form";
import { videoChoices } from "./video-choices";

// Apart from the calendars, which only say where meetings appear. Organisers only.
export const VideoCalls = ({ event }: { event: EventDetail }) => {
  const shown = event.role === MemberRole.Organiser;
  const { data: connections } = useQuery({
    ...orpc.connection.list.queryOptions({ input: { eventId: event.id } }),
    enabled: shown,
  });

  if (!shown) {
    return null;
  }

  const choices = videoChoices(connections ?? []);
  const covered =
    connections !== undefined && event.format === EventFormat.InPerson;
  const options =
    connections === undefined ? (
      <Skeleton className="h-64 w-full" />
    ) : (
      // Connecting or disconnecting can change which choices are open, so the form starts over.
      <VideoCallsForm
        choices={choices}
        event={event}
        key={choices.map((choice) => choice.disabled === true).join()}
      />
    );

  return (
    <section aria-labelledby="video-heading">
      <SettingsCard className="md:border-t">
        <div className="flex flex-col gap-1 px-5 py-6 sm:px-8 md:pt-8">
          <h2 className="text-lg font-semibold" id="video-heading">
            Video calls
          </h2>
          <p className="text-muted-foreground text-sm">
            One way to join each online meeting, whichever calendars it is on.
            Meetings that already have a Meet or Teams link keep it.
          </p>
        </div>
        {covered ? (
          <InPersonVideo choices={choices} eventId={event.id}>
            {options}
          </InPersonVideo>
        ) : (
          <div className="px-5 pb-6 sm:px-8 md:pb-8">{options}</div>
        )}
      </SettingsCard>
    </section>
  );
};
