import { ConnectorKind } from "@bmc/models/connector";
import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import type { EventVideo } from "@bmc/models/video";
import { eventVideoSchema, VideoProvider } from "@bmc/models/video";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { UsersIcon, VideoIcon } from "lucide-react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import type { Choice } from "@/components/form/choice-field";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import { LinkedConnector } from "./linked-connector";

const COULD_NOT_SAVE =
  "We couldn't save your video calls. Check your connection and try again.";

const MEET_COPY = {
  notConnected:
    "Give each online meeting its own Meet link, without touching your calendar.",
  connected: "Ready to make Meet links.",
  consequence: "new meetings are not getting Meet links.",
};

const TEAMS_COPY = {
  notConnected:
    "Give each online meeting its own Teams link, without touching your calendar. Needs a work or school account.",
  connected: "Ready to make Teams links.",
  consequence: "new meetings are not getting Teams links.",
};

// What can make calls. Google Calendar does so only while Google Meet is not connected.
interface Makers {
  googleCalendar: boolean;
  meet: boolean;
  teams: boolean;
}

const describeMeet = (makers: Makers): string => {
  if (makers.meet) {
    return "Each meeting gets its own Meet link.";
  }

  if (makers.googleCalendar) {
    return "Google Calendar makes each meeting's link.";
  }

  return "Connect Google Meet above first.";
};

interface VideoValues {
  video: VideoProvider;
  videoUrl: string;
}

// The field keeps what was typed while another choice is picked; only custom video sends it.
const toEventVideo = ({ video, videoUrl }: VideoValues): EventVideo => ({
  video,
  videoUrl: video === VideoProvider.Custom ? videoUrl.trim() : null,
});

const formSchema = z
  .object({ video: z.enum(VideoProvider), videoUrl: z.string() })
  .transform(toEventVideo)
  .pipe(eventVideoSchema);

const choicesFor = (makers: Makers): Choice<VideoProvider>[] => [
  {
    value: VideoProvider.GoogleMeet,
    label: "Google Meet",
    description: describeMeet(makers),
    disabled: !(makers.meet || makers.googleCalendar),
  },
  {
    value: VideoProvider.MicrosoftTeams,
    label: "Microsoft Teams",
    description: makers.teams
      ? "Each meeting gets its own Teams link."
      : "Connect Microsoft Teams above first.",
    disabled: !makers.teams,
  },
  {
    value: VideoProvider.Custom,
    label: "Your own link",
    description: "Every meeting shares one link, such as a Zoom room.",
  },
  {
    value: VideoProvider.None,
    label: "No link",
    description: "Tell people how to join yourself.",
  },
];

// Meet and Teams links only come from something connected; without it there is no link.
const videoInUse = (event: EventDetail, makers: Makers) => {
  const unmade =
    (event.video === VideoProvider.GoogleMeet &&
      !(makers.meet || makers.googleCalendar)) ||
    (event.video === VideoProvider.MicrosoftTeams && !makers.teams);

  return unmade ? VideoProvider.None : event.video;
};

const selectVideo = (state: { values: VideoValues }): VideoProvider =>
  state.values.video;

const VideoCallsForm = ({
  disabled,
  makers,
  event,
}: {
  disabled: boolean;
  makers: Makers;
  event: EventDetail;
}) => {
  const queryClient = useQueryClient();
  const updateVideo = useMutation(
    orpc.event.updateVideo.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.event.get.key() });
        toast.success("Video calls saved");
      },
    })
  );
  const defaultValues: VideoValues = {
    video: videoInUse(event, makers),
    videoUrl: event.videoUrl ?? "",
  };
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: formSchema },
    onSubmit: async ({ value, formApi }) => {
      await updateVideo
        .mutateAsync({ eventId: event.id, ...toEventVideo(value) })
        .then(() => {
          formApi.reset(value);
        })
        .catch(() => undefined);
    },
  });
  const choices = choicesFor(makers).map((choice) => ({
    ...choice,
    disabled: disabled || choice.disabled,
  }));
  const hasChanges = useStore(form.store, (state) => !state.isDefaultValue);

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <form.AppField name="video">
          {(field) => (
            <field.ChoiceField choices={choices} label="Where people join" />
          )}
        </form.AppField>
        <form.Subscribe selector={selectVideo}>
          {(video) =>
            video === VideoProvider.Custom && !disabled ? (
              <form.AppField name="videoUrl">
                {(field) => (
                  <field.TextField
                    description="Back-to-back meetings land in the same call, so turn on a waiting room if you can."
                    inputMode="url"
                    label="Meeting link"
                  />
                )}
              </form.AppField>
            ) : null
          }
        </form.Subscribe>
        {updateVideo.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {errorMessage(updateVideo.error, COULD_NOT_SAVE)}
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="flex justify-end">
          <form.SubmitButton
            disabled={disabled || !hasChanges}
            label="Save video calls"
            pendingLabel="Saving…"
          />
        </div>
      </form.AppForm>
    </form>
  );
};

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

  const kinds = connections?.map(({ kind }) => kind) ?? [];
  const makers = {
    googleCalendar: kinds.includes(ConnectorKind.GoogleCalendar),
    meet: kinds.includes(ConnectorKind.GoogleMeet),
    teams: kinds.includes(ConnectorKind.MicrosoftTeams),
  };

  return (
    <section aria-labelledby="video-heading" className="flex flex-col gap-4">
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
              to="/events/$eventId/settings/general"
            >
              Change the format
            </Link>{" "}
            to Online or Hybrid to use them.
          </p>
        ) : null}
      </div>
      <ul
        aria-label="Video services"
        className="-mx-5 flex flex-col border-y md:mx-0 md:gap-3 md:border-0"
      >
        <LinkedConnector
          copy={MEET_COPY}
          disabled={inPerson}
          event={event}
          icon={VideoIcon}
          kind={ConnectorKind.GoogleMeet}
          returnPath="meet"
        />
        <LinkedConnector
          copy={TEAMS_COPY}
          disabled={inPerson}
          event={event}
          icon={UsersIcon}
          kind={ConnectorKind.MicrosoftTeams}
          returnPath="teams"
        />
      </ul>
      {connections === undefined ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        // Connecting or disconnecting something changes the choices, so the form starts over.
        <VideoCallsForm
          disabled={inPerson}
          event={event}
          key={Object.values(makers).join()}
          makers={makers}
        />
      )}
    </section>
  );
};
