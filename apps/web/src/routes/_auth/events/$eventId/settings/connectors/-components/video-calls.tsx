import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { SettingsCard } from "../../-components/settings-card";
import { VideoCallsForm } from "./video-calls-form";
import { videoChoices } from "./video-choices";

// Apart from the calendars, which only say where meetings appear. Organisers only. Greyed out
// for an in-person event, which has no calls to make.
export const VideoCalls = ({ event }: { event: EventDetail }) => {
  const shown = event.role === MemberRole.Organiser;
  const inPerson = event.format === EventFormat.InPerson;
  const { data: connections } = useQuery({
    ...orpc.connection.list.queryOptions({ input: { eventId: event.id } }),
    enabled: shown,
  });

  if (!shown) {
    return null;
  }

  const choices = videoChoices(connections ?? []);

  return (
    <section aria-labelledby="video-heading">
      <SettingsCard className="gap-6 px-5 py-6 sm:px-8 md:border-t md:py-8">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold" id="video-heading">
            Video calls
          </h2>
          <p className="text-muted-foreground text-sm">
            One way to join each online meeting, whichever calendars it is on.
            Meetings that already have a Meet or Teams link keep it.
          </p>
          {inPerson ? (
            <p className="text-sm">
              This event is in person, so it has no video calls.{" "}
              <Link
                className="underline underline-offset-4"
                params={{ eventId: event.id }}
                to="/events/$eventId/settings/interviews"
              >
                Change the format
              </Link>{" "}
              to Online or Hybrid to use them.
            </p>
          ) : null}
        </div>
        {connections === undefined ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          // Connecting or disconnecting can change which choices are open, so the form starts over.
          <VideoCallsForm
            choices={choices}
            disabled={inPerson}
            event={event}
            key={choices.map((choice) => choice.disabled === true).join()}
          />
        )}
      </SettingsCard>
    </section>
  );
};
