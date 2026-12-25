import type { EventVideo } from "@bmc/models/video";
import { eventVideoSchema, VideoProvider } from "@bmc/models/video";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../../-components/event-detail";
import type { VideoChoice } from "./video-choices";
import { videoInUse } from "./video-choices";
import { VideoField } from "./video-field";

const COULD_NOT_SAVE =
  "We couldn't save your video calls. Check your connection and try again.";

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

const selectVideo = (state: { values: VideoValues }): VideoProvider =>
  state.values.video;

export const VideoCallsForm = ({
  choices,
  disabled,
  event,
}: {
  choices: VideoChoice[];
  disabled: boolean;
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
    video: videoInUse(event.video, choices),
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
  const hasChanges = useStore(form.store, (state) => !state.isDefaultValue);

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <form.AppField name="video">
          {() => (
            <VideoField
              choices={choices}
              disabled={disabled}
              eventId={event.id}
            />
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
