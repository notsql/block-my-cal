import { ConnectorKind, connectors } from "@bmc/models/connector";
import { VideoProvider } from "@bmc/models/video";
import type { LucideIcon } from "lucide-react";
import { LinkIcon, VideoOffIcon } from "lucide-react";

import type { Choice } from "@/components/form/choice-field";

import type { ConnectorCopy, Linked } from "./linked-connector-status";
import { describeLinked } from "./linked-connector-status";

type Connection = Linked & { kind: ConnectorKind };

// A service that makes a link for each meeting once it is connected.
export interface VideoService {
  kind: ConnectorKind;
  linked: Linked | undefined;
  // The route beside this page that links the event once the provider sends them back.
  returnPath: string;
}

export type VideoChoice = Choice<VideoProvider> & { description: string } & (
    | { icon: LucideIcon; service?: undefined }
    | { service: VideoService }
  );

const MEET_COPY: ConnectorCopy = {
  notConnected:
    "Give each online meeting its own Meet link, without touching your calendar.",
  connected: "Ready to make Meet links.",
  consequence: "new meetings are not getting Meet links.",
};

const TEAMS_COPY: ConnectorCopy = {
  notConnected:
    "Give each online meeting its own Teams link, without touching your calendar. Needs a work or school account.",
  connected: "Ready to make Teams links.",
  consequence: "new meetings are not getting Teams links.",
};

// Google Calendar makes Meet links too, but only while Google Meet is not connected.
export const videoChoices = (connections: Connection[]): VideoChoice[] => {
  const linkedAs = (kind: ConnectorKind) =>
    connections.find((connection) => connection.kind === kind);
  const meet = linkedAs(ConnectorKind.GoogleMeet);
  const teams = linkedAs(ConnectorKind.MicrosoftTeams);
  const calendarMakesLinks =
    meet === undefined && linkedAs(ConnectorKind.GoogleCalendar) !== undefined;

  return [
    {
      value: VideoProvider.GoogleMeet,
      label: connectors[ConnectorKind.GoogleMeet].title,
      description: calendarMakesLinks
        ? "Google Calendar makes each meeting's link."
        : describeLinked(meet, MEET_COPY, ConnectorKind.GoogleMeet),
      disabled: meet === undefined && !calendarMakesLinks,
      service: {
        kind: ConnectorKind.GoogleMeet,
        linked: meet,
        returnPath: "meet",
      },
    },
    {
      value: VideoProvider.MicrosoftTeams,
      label: connectors[ConnectorKind.MicrosoftTeams].title,
      description: describeLinked(
        teams,
        TEAMS_COPY,
        ConnectorKind.MicrosoftTeams
      ),
      disabled: teams === undefined,
      service: {
        kind: ConnectorKind.MicrosoftTeams,
        linked: teams,
        returnPath: "teams",
      },
    },
    {
      value: VideoProvider.Custom,
      label: "Your own link",
      description: "Every meeting shares one link, such as a Zoom room.",
      icon: LinkIcon,
    },
    {
      value: VideoProvider.None,
      label: "No link",
      description: "Tell people how to join yourself.",
      icon: VideoOffIcon,
    },
  ];
};

// Meet and Teams links only come from something connected; without it there is no link.
export const videoInUse = (
  saved: VideoProvider,
  choices: VideoChoice[]
): VideoProvider => {
  const choice = choices.find(({ value }) => value === saved);

  return choice?.disabled ? VideoProvider.None : saved;
};
