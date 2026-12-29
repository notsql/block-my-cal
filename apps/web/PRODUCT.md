# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Organisers** run a recruitment event: one round or booking campaign. Often student society committee members; later university offices, graduate recruiters and small organisations without an ATS. They set the event up, watch who has booked, and send drafted meetings. Mostly on a laptop.
- **Hosts** sit on interview panels. Often volunteers who log in for a week or so a year. They mark their availability, join teams, and see the meetings they are on. Hosts can also edit general settings, teams and the form, open and close bookings, and invite or remove other hosts. Only organisers manage guests, meetings, rooms and connectors, change roles or delete the event.
- **Guests** are applicants from outside, with no account. They open one public or invite-only link, pick their teams and every slot they can make, then accept the meeting they are sent. Often on a phone, and often seeing the product for the first time.

## Product Purpose

notcal schedules many-to-many recruitment events: many hosts, many guests, one link each, without per-seat pricing. It replaces the Google Forms and Sheets routine of availability in a sheet, matching by hand and invites by hand.

Success: an organiser runs a whole round end to end in the app, hosts only have to mark availability, and guests book in two clicks.

## Positioning

Panels form from team pools: each team has a minimum and maximum number of hosts, and a guest who picks several teams gets one meeting whose panel covers all of them, shown only at slots where every chosen team can staff it. Rooms have their own availability. Hosts join free; organisers pay by scheduled meetings, not seats. Calendly and Cal.com charge per seat and do not form panels from pools.

## Operating Context

- An event has teams, hosts, rooms, availability blocks (dated ranges, no weekly recurrence), guests and meetings.
- Meetings move through draft, sent, accepted and cancelled. The assigner writes drafts (immediately as each guest submits, or in bulk after a deadline); an organiser reviews and sends them, one or many at a time; the guest accepts.
- Meetings that lose a host or room are flagged "needs attention" when auto-reassign is off or no repair exists.
- One time zone per event, chosen by the organiser and named wherever times appear.
- Email is the only notification channel; Google Calendar and Meet come in a later phase.

## Capabilities and Constraints

- Web screens (phase 3): a simple landing page at `/`; sign-in and sign-up; invite acceptance (`invite/$token`); My events; create event; per event: dashboard, setup, people, availability (week grid painting date blocks for any host or room), meetings (drafts and sent, multi-select send, My meetings filter); public booking (`e/$slug`); guest's own booking (`g/$token`: change slots, accept, cancel).
- A privacy notice appears on the booking page.
- Built with TanStack Start, React 19, Tailwind 4 and shadcn components from `packages/ui`. Data comes only through the oRPC client.
- Sign-in is by emailed code, Google or Microsoft. There are no passwords.
- Terms: event, meeting (labelled "Interview" on recruitment events), organiser, host, guest, team, room, slot.
- Undecided: pricing figures and billing (out of v1); the landing page must not state prices.

## Brand Commitments

The name is notcal. No logo, palette, voice or theme default is fixed.

UI copy uses British spelling (organise, colour, cancelled). Dates are DD/MM/YYYY and times 24-hour.

## Evidence on Hand

None. There are no customers, testimonials, usage figures or logos. Future work must not invent any.

## Product Principles

1. The guest's path is the shortest one: one link, pick teams and slots, done. It is also the growth loop, since every guest sees the product.
2. Volunteers must not need training: a host who visits once a year should be able to mark availability without help.
3. Nothing reaches a guest until a person sends it: the system drafts, people decide.
4. Show the state of the whole event at a glance: invited, submitted, drafted, sent, accepted, unassigned, host load.
5. Times are never ambiguous: always in the event's time zone, with the zone named.

## Accessibility & Inclusion

WCAG 2.2 AA. Labelled inputs, real ARIA and full keyboard use, including the availability grid and slot picking. Guests may be on small phones with poor connections.
