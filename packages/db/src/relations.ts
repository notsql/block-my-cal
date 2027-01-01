import { defineRelations } from "drizzle-orm";

import { account, session, user, verification } from "./schema/auth";
import { availabilityBlock } from "./schema/availability-block";
import { event } from "./schema/event";
import { eventConnection } from "./schema/event-connection";
import { eventMember } from "./schema/event-member";
import { formItem } from "./schema/form-item";
import { guest } from "./schema/guest";
import { guestAnswer } from "./schema/guest-answer";
import { guestAvailability } from "./schema/guest-availability";
import { guestEmailCode } from "./schema/guest-email-code";
import { guestSlotChoice } from "./schema/guest-slot-choice";
import { guestTeam } from "./schema/guest-team";
import { job } from "./schema/job";
import { meeting } from "./schema/meeting";
import { meetingCalendarEvent } from "./schema/meeting-calendar-event";
import { meetingGuest } from "./schema/meeting-guest";
import { meetingHost } from "./schema/meeting-host";
import { meetingTeam } from "./schema/meeting-team";
import { memberTeam } from "./schema/member-team";
import { room } from "./schema/room";
import { team } from "./schema/team";

const schema = {
  user,
  session,
  account,
  verification,
  availabilityBlock,
  event,
  eventConnection,
  eventMember,
  formItem,
  guest,
  guestAnswer,
  guestAvailability,
  guestEmailCode,
  guestSlotChoice,
  guestTeam,
  job,
  meeting,
  meetingCalendarEvent,
  meetingGuest,
  meetingHost,
  meetingTeam,
  memberTeam,
  room,
  team,
};

// Every relation lives here, in one place, so relations can point both ways without circular imports.
export const relations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
    accounts: r.many.account({ from: r.user.id, to: r.account.userId }),
    eventMembers: r.many.eventMember({
      from: r.user.id,
      to: r.eventMember.userId,
    }),
  },
  session: {
    user: r.one.user({
      from: r.session.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  account: {
    user: r.one.user({
      from: r.account.userId,
      to: r.user.id,
      optional: false,
    }),
    connections: r.many.eventConnection({
      from: r.account.id,
      to: r.eventConnection.accountId,
    }),
  },
  event: {
    teams: r.many.team({ from: r.event.id, to: r.team.eventId }),
    members: r.many.eventMember({
      from: r.event.id,
      to: r.eventMember.eventId,
    }),
    connections: r.many.eventConnection({
      from: r.event.id,
      to: r.eventConnection.eventId,
    }),
    form: r.many.formItem({ from: r.event.id, to: r.formItem.eventId }),
    guestEmailCodes: r.many.guestEmailCode({
      from: r.event.id,
      to: r.guestEmailCode.eventId,
    }),
  },
  formItem: {
    event: r.one.event({
      from: r.formItem.eventId,
      to: r.event.id,
      optional: false,
    }),
    answers: r.many.guestAnswer({
      from: r.formItem.id,
      to: r.guestAnswer.itemId,
    }),
  },
  guestAnswer: {
    guest: r.one.guest({
      from: r.guestAnswer.guestId,
      to: r.guest.id,
      optional: false,
    }),
    item: r.one.formItem({
      from: r.guestAnswer.itemId,
      to: r.formItem.id,
      optional: false,
    }),
  },
  guestEmailCode: {
    event: r.one.event({
      from: r.guestEmailCode.eventId,
      to: r.event.id,
      optional: false,
    }),
  },
  eventConnection: {
    event: r.one.event({
      from: r.eventConnection.eventId,
      to: r.event.id,
      optional: false,
    }),
    account: r.one.account({
      from: r.eventConnection.accountId,
      to: r.account.id,
      optional: false,
    }),
  },
  eventMember: {
    event: r.one.event({
      from: r.eventMember.eventId,
      to: r.event.id,
      optional: false,
    }),
    user: r.one.user({ from: r.eventMember.userId, to: r.user.id }),
    memberTeams: r.many.memberTeam({
      from: r.eventMember.id,
      to: r.memberTeam.memberId,
    }),
    blocks: r.many.availabilityBlock({
      from: r.eventMember.id,
      to: r.availabilityBlock.memberId,
    }),
  },
  memberTeam: {
    member: r.one.eventMember({
      from: r.memberTeam.memberId,
      to: r.eventMember.id,
      optional: false,
    }),
    team: r.one.team({
      from: r.memberTeam.teamId,
      to: r.team.id,
      optional: false,
    }),
  },
  team: {
    event: r.one.event({
      from: r.team.eventId,
      to: r.event.id,
      optional: false,
    }),
  },
  room: {
    event: r.one.event({
      from: r.room.eventId,
      to: r.event.id,
      optional: false,
    }),
    blocks: r.many.availabilityBlock({
      from: r.room.id,
      to: r.availabilityBlock.roomId,
    }),
  },
  availabilityBlock: {
    event: r.one.event({
      from: r.availabilityBlock.eventId,
      to: r.event.id,
      optional: false,
    }),
    member: r.one.eventMember({
      from: r.availabilityBlock.memberId,
      to: r.eventMember.id,
    }),
    room: r.one.room({ from: r.availabilityBlock.roomId, to: r.room.id }),
  },
  guest: {
    event: r.one.event({
      from: r.guest.eventId,
      to: r.event.id,
      optional: false,
    }),
    guestTeams: r.many.guestTeam({
      from: r.guest.id,
      to: r.guestTeam.guestId,
    }),
    availability: r.many.guestAvailability({
      from: r.guest.id,
      to: r.guestAvailability.guestId,
    }),
    slotChoices: r.many.guestSlotChoice({
      from: r.guest.id,
      to: r.guestSlotChoice.guestId,
    }),
    answers: r.many.guestAnswer({
      from: r.guest.id,
      to: r.guestAnswer.guestId,
    }),
    meetingGuests: r.many.meetingGuest({
      from: r.guest.id,
      to: r.meetingGuest.guestId,
    }),
  },
  guestTeam: {
    guest: r.one.guest({
      from: r.guestTeam.guestId,
      to: r.guest.id,
      optional: false,
    }),
    team: r.one.team({
      from: r.guestTeam.teamId,
      to: r.team.id,
      optional: false,
    }),
  },
  guestAvailability: {
    guest: r.one.guest({
      from: r.guestAvailability.guestId,
      to: r.guest.id,
      optional: false,
    }),
  },
  guestSlotChoice: {
    guest: r.one.guest({
      from: r.guestSlotChoice.guestId,
      to: r.guest.id,
      optional: false,
    }),
  },
  meeting: {
    event: r.one.event({
      from: r.meeting.eventId,
      to: r.event.id,
      optional: false,
    }),
    room: r.one.room({ from: r.meeting.roomId, to: r.room.id }),
    sender: r.one.user({ from: r.meeting.sentBy, to: r.user.id }),
    meetingTeams: r.many.meetingTeam({
      from: r.meeting.id,
      to: r.meetingTeam.meetingId,
    }),
    meetingHosts: r.many.meetingHost({
      from: r.meeting.id,
      to: r.meetingHost.meetingId,
    }),
    meetingGuests: r.many.meetingGuest({
      from: r.meeting.id,
      to: r.meetingGuest.meetingId,
    }),
    calendarEvents: r.many.meetingCalendarEvent({
      from: r.meeting.id,
      to: r.meetingCalendarEvent.meetingId,
    }),
  },
  meetingCalendarEvent: {
    meeting: r.one.meeting({
      from: r.meetingCalendarEvent.meetingId,
      to: r.meeting.id,
      optional: false,
    }),
  },
  meetingTeam: {
    meeting: r.one.meeting({
      from: r.meetingTeam.meetingId,
      to: r.meeting.id,
      optional: false,
    }),
    team: r.one.team({
      from: r.meetingTeam.teamId,
      to: r.team.id,
      optional: false,
    }),
  },
  meetingHost: {
    meeting: r.one.meeting({
      from: r.meetingHost.meetingId,
      to: r.meeting.id,
      optional: false,
    }),
    member: r.one.eventMember({
      from: r.meetingHost.memberId,
      to: r.eventMember.id,
      optional: false,
    }),
    user: r.one.user({
      from: r.meetingHost.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  meetingGuest: {
    meeting: r.one.meeting({
      from: r.meetingGuest.meetingId,
      to: r.meeting.id,
      optional: false,
    }),
    guest: r.one.guest({
      from: r.meetingGuest.guestId,
      to: r.guest.id,
      optional: false,
    }),
  },
}));
