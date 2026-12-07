import { defineRelations } from "drizzle-orm";
import * as auth from "./schema/auth";
import * as availabilityBlock from "./schema/availability-block";
import * as event from "./schema/event";
import * as eventMember from "./schema/event-member";
import * as guest from "./schema/guest";
import * as guestSlotChoice from "./schema/guest-slot-choice";
import * as guestTeam from "./schema/guest-team";
import * as job from "./schema/job";
import * as meeting from "./schema/meeting";
import * as meetingGuest from "./schema/meeting-guest";
import * as meetingHost from "./schema/meeting-host";
import * as meetingTeam from "./schema/meeting-team";
import * as memberTeam from "./schema/member-team";
import * as room from "./schema/room";
import * as team from "./schema/team";

const schema = {
  ...auth,
  ...availabilityBlock,
  ...event,
  ...eventMember,
  ...guest,
  ...guestSlotChoice,
  ...guestTeam,
  ...job,
  ...meeting,
  ...meetingGuest,
  ...meetingHost,
  ...meetingTeam,
  ...memberTeam,
  ...room,
  ...team,
};

export const relations = {
  ...defineRelations(schema),
  ...auth.authRelations,
  ...availabilityBlock.availabilityBlockRelations,
  ...event.eventRelations,
  ...eventMember.eventMemberRelations,
  ...guest.guestRelations,
  ...guestSlotChoice.guestSlotChoiceRelations,
  ...guestTeam.guestTeamRelations,
  ...meeting.meetingRelations,
  ...meetingGuest.meetingGuestRelations,
  ...meetingHost.meetingHostRelations,
  ...meetingTeam.meetingTeamRelations,
  ...memberTeam.memberTeamRelations,
  ...room.roomRelations,
  ...team.teamRelations,
};
