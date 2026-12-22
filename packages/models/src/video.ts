import { z } from "zod";

// Where an event's online meetings happen: one kind of call per event, so everyone on a
// meeting joins the same one however many calendars it is on.
export const VideoProvider = {
  GoogleMeet: "google_meet",
  MicrosoftTeams: "microsoft_teams",
  // One link the organiser gives, shared by every meeting.
  Custom: "custom",
  None: "none",
} as const;
export type VideoProvider = (typeof VideoProvider)[keyof typeof VideoProvider];

export const eventVideoSchema = z
  .object({
    video: z.enum(VideoProvider),
    videoUrl: z
      .url({
        protocol: /^https$/u,
        message: "Enter a full link, starting with https://",
      })
      .nullable(),
  })
  .refine(
    ({ video, videoUrl }) =>
      video !== VideoProvider.Custom || videoUrl !== null,
    { message: "Enter the link everyone joins", path: ["videoUrl"] }
  )
  .refine(
    ({ video, videoUrl }) =>
      video === VideoProvider.Custom || videoUrl === null,
    { message: "Only your own link needs an address", path: ["videoUrl"] }
  );

export type EventVideo = z.infer<typeof eventVideoSchema>;
