---
name: notcal
description: Many-to-many interview scheduling, drawn as a module timetable where team availability overlaps into bookable slots.
colors:
  cobalt: "oklch(0.5 0.19 258)"
  ink: "oklch(0.2 0.012 265)"
  ink-on: "oklch(0.99 0 0)"
  paper: "oklch(1 0 0)"
  mist: "oklch(0.965 0.004 260)"
  slate-muted: "oklch(0.48 0.012 265)"
  ground: "oklch(0.9825 0.002 260)"
  hairline: "oklch(0.91 0.006 260)"
  input-stroke: "oklch(0.87 0.008 260)"
  grid-line: "oklch(0.94 0.005 260)"
  selection: "oklch(0.9 0.06 258)"
  destructive: "oklch(0.55 0.21 27)"
  warning: "oklch(0.67 0.14 92)"
  warning-fill: "oklch(0.86 0.17 92)"
  warning-ink: "oklch(0.48 0.1 85)"
  warning-tint: "oklch(0.975 0.045 98)"
  team-1: "oklch(0.58 0.15 145)"
  team-1-tint: "oklch(0.95 0.045 145)"
  team-2: "oklch(0.66 0.15 60)"
  team-2-tint: "oklch(0.96 0.05 80)"
  team-3: "oklch(0.6 0.12 175)"
  team-3-tint: "oklch(0.95 0.04 175)"
  team-4: "oklch(0.63 0.2 10)"
  team-4-tint: "oklch(0.95 0.035 10)"
typography:
  display:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.11
    letterSpacing: "-0.025em"
  page-title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.11
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  time:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    fontFeature: '"tnum" 1'
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  pill: "9999px"
spacing:
  gutter-mobile: "20px"
  gutter: "32px"
  section-mobile: "96px"
  section: "128px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.ink-on}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "oklch(0.5 0.19 258 / 0.8)"
  button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.mist}"
  button-ghost:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "4px 10px"
    height: "40px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  badge-secondary:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
    height: "20px"
  team-toggle-pressed:
    backgroundColor: "{colors.team-1-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  slot-block:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.ink-on}"
    typography: "{typography.time}"
    rounded: "{rounded.sm}"
  team-lane:
    backgroundColor: "{colors.team-1}"
    rounded: "{rounded.pill}"
    width: "5px"
  event-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "16px"
---

# Design System: notcal

## Overview

**Creative North Star: "The Resolved Timetable"**

notcal looks like a university module timetable after the clash has been sorted out. Everything sits on plain white, separated by hairlines; type is one cool ink, and every decisive mark (primary actions, focus, the bookable slot) is one cobalt. Otherwise the only colour on screen is a team: thin rounded lanes in green, amber, teal and rose show who is free, and where every chosen team overlaps, a solid cobalt block with white tabular time marks the bookable slot. The product's mechanism is the picture.

The system is shadcn's Vega style on base-ui, used as shipped and tuned rather than replaced: one cobalt primary, hairline borders, gently curved corners, a near-flat surface. Density is calm on persuasion surfaces (wide margins, 4.5rem display headline) and plain on operating surfaces (a 56rem column, outlined rows, badges). The world is light only for now.

Archivo, a single variable grotesque, carries everything: tightly tracked at display sizes, plain at body, tabular wherever a time or date appears.

**Key Characteristics:**

- White paper, cool-grey grid lines (the timetable ruling is drawn only inside calendars, never behind a page).
- One ink for type; one cobalt for primary actions, focus and bookable slots.
- Colour only ever means a team.
- Archivo throughout; negative tracking on display; tabular figures for times.
- shadcn Vega components only; near-flat, hairline-bordered surfaces.
- Times 24-hour and dates DD/MM/YYYY by default, and always for guests and emails; signed-in people can choose other formats for their own screens. Guest pages and emails always name the time zone; signed-in event screens name it only when it differs from the viewer's own.

## Colors

A cool ink-on-paper palette with one cobalt for action, and four team hues held in reserve for meaning.

### Primary

- **Timetable Cobalt** (`cobalt`, the `primary` token): primary buttons, default badges ("Taking bookings"), bookable slot blocks and the focus ring. **Ink-On White** (`ink-on`) is the text on cobalt.
- **Timetable Ink** (`ink`, the `foreground` token): text, headings and the wordmark.

### Tertiary: team hues

- **Panel Green** (`team-1`), **Amber Lane** (`team-2`), **Teal Lane** (`team-3`), **Rose Lane** (`team-4`): one per team, as availability lanes, toggle swatches and legend ticks. Each has a pale **tint** used as the pressed fill of that team's toggle and behind that team's interviewer tags. Rose is defined for a fourth team. The chart tokens alias these four, so any future chart inherits the same meaning.

### Neutral

- **Paper** (`paper`): page, card and input background.
- **Mist** (`mist`): secondary and muted surfaces, hover fills, secondary badges.
- **Muted Slate** (`slate-muted`): secondary text, ledes, hour labels, footers.
- **Ground** (`ground`): the page behind an event's white cards, a solid colour so sticky bars can match it.
- **Hairline** (`hairline`): every border and divider.
- **Input Stroke** (`input-stroke`): input and outline-toggle borders, a step darker than hairline.
- **Grid Line** (`grid-line`): the hour ruling inside timetable figures (the availability and booking grids). Never a page background.
- **Selection** (`selection`): text selection fill, and selected guests in the schedule, as a list or a table.
- **Destructive Red** (`destructive`): form errors and destructive alerts only, applied at 10% fill with red text.
- **Warning Yellow** (`warning`, with `warning-tint`, `warning-ink` and `warning-fill`): something the person still has to set up, such as a member's missing availability. It colours that banner and the 8px dot on the matching tab. It is yellower than Amber Lane so it never reads as a team.

### Named Rules

**The Team Colour Rule.** Apart from cobalt, destructive red and warning yellow, colour only ever means a team. Cobalt means "act here" or "bookable"; other status, emphasis and decoration are ink, cobalt, slate or mist; any other hue appearing outside a team is a bug. The Everyone calendar's shades are steps of cobalt, not hues of their own.

**The Cobalt Slot Rule.** A bookable or sent slot is a solid cobalt block with a white tabular time. Drafts are dashed outlines; unpicked options are hairline outlines. Slots are never tinted a team colour.

## Typography

**Display Font:** Archivo (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Archivo
**Label/Mono Font:** Archivo with tabular figures

**Character:** One variable grotesque, self-hosted (latin and latin-ext, weights 100 to 900). Semibold with tight negative tracking gives the headlines a printed-timetable firmness; body stays at regular weight and relaxed leading.

### Hierarchy

- **Display** (600, 2.25rem on phones, 3.75rem from sm; leading 1.02; tracking -0.035em; balanced): the landing hero headline only.
- **Headline** (600, 1.875rem to 2.25rem, 3rem for the closing band; tracking -0.025em; balanced): landing section heads.
- **Page title** (600, 1.875rem to 2.25rem; tracking -0.02em): app page h1 ("Account"); 1.5rem on a white sheet ("My events", "Create an event"); 1.5rem on the login card.
- **Title** (600, 1rem to 1.125rem): card titles, event names, role names.
- **Settings titles** (600, tracking -0.02em on the first): 1.5rem for an event settings page, 1.125rem for each section in it. Sections are split by hairlines, with 0.875rem labels inside, as on Account and Settings.
- **Body** (400, 1rem, 1.125rem for ledes from sm; leading 1.625; muted slate; pretty wrapping): ledes and descriptions, kept under 42rem.
- **Label** (500, 0.875rem): buttons, toggles, status lines, form labels.
- **Time** (500, 0.6875rem to 0.75rem, tabular): slot times, hour labels, legends, date ranges.
- **Wordmark** (600, 16px, tracking -0.02em) beside the 24px logo mark.

### Named Rules

**The Tabular Time Rule.** Every time and date is set with tabular figures, by default times as 24-hour `HH:MM` and dates as `DD/MM/YYYY`. Guest pages, the landing page and emails always use those; signed-in screens follow the format the person chose in Settings (`useFormat`). Guest pages and emails always name the zone of their times. Signed-in event screens name the event's zone only when it differs from the viewer's own (`isLocalTimeZone`).

## Layout

Marketing surfaces use a 72rem centred column; signed-in app surfaces use a 56rem column. Horizontal gutters are 20px on phones and 32px from sm (640px). The bar is 64px tall on public pages and 56px with a bottom hairline in the app.

The landing hero is centred: the headline (two lines from sm), lede, Start an event and How it works, and the who-pays line, then a large preview of the guest booking page (max 64rem) below them. Sections are separated by 96px (128px from sm) of space or by hairline rules; the "how it works" list is a definition list of three ruled columns from lg, each role headed by a tiny role mark.

The working availability grid keeps its own geometry. From sm it sits in a panel: one card in the usual column, headed by the tab's title and one line of instruction, then a mist toolbar (month and year, week arrows) on top, a mist save bar (hours switch over the time zone, Discard, Save) at the foot, and the hours scrolling between them under pinned day headings, their lines running to the panel's edges and up through the headings, which a full-width rule closes. Headings read as a calendar's ("Mon 11"), weekends muted and today's date in an ink circle. The panel is never taller than the screen. Tabs under the title switch between the person's own times and Everyone, the same calendar to look at only: each cell is one of five shades of cobalt, darker the more of those compared who have marked times are free, and clearly darkest where all are, with no lines inside a stretch of one shade. Under the toolbar, a pill for each person, solid cobalt while they are compared and white with slate text when not, sits over a small key from Fewer free to Everyone free; hovering a cell outlines it in ink and names who is free in a tooltip, keeps their pills solid and turns the rest of those compared pale cobalt, while hovering a pill gives it an ink border and shows that person's times alone. No state changes a pill's size. A finger's tap on a cell does the same as hovering it, without the tooltip, and holds until the cell is tapped again or another week or all hours are shown. On phones the pills, in one row that swipes sideways to the screen's edges, and the key sit in the bar at the bottom of the screen with the hours switch. A marked block on the person's own calendar is one solid cobalt shape, with no lines across it. On phones the same toolbar, headings, grid and save bar run edge to edge with no panel around them: the page scrolls, and two days show at a time under a swipeable week row, and the days scroll on into the weeks either side. Hour labels follow the person's clock ("09:00" or "9 am"), and each marked block carries its times. Cells are 15 minutes whatever an interview's length, though a phone draws only the hour lines. A finger dragged over the grid only scrolls: a tap marks one interview's length or selects a block, a second tap clears the block, and the selected block has a small round grip in a 44px target on its top and bottom edges to drag it longer or shorter. A mouse or pen paints by dragging, and a click marks one interview's length.

Every calendar, on phones too, sizes its hours to the screen: all of them at once, or 12 when there are more, with space above the first and below the last. The closing time is labelled and the day lines run on to the foot. An hour is never under 24px, nor over 72px (112px in a panel), so a short window scrolls and a short day leaves lined space.

The schedule's calendar view is the same toolbar, headings and phone layout, flat inside the Responses sheet with no box or save bar of its own, with each meeting a block from its exact start to its exact end, its name at the top. Meetings that overlap share the day's width side by side. In the list, names and emails stop at a fixed width: a name loses its end, an email its middle, and hovering shows either whole.

From lg the schedule has one toolbar row, inside the Responses sheet under its title, white and stuck under the event bar as the guests scroll: search, status and the view on the left, actions on the right. No intro line sits above it, and the time zone, when it differs from the viewer's own, goes in the footer beside the guest count, which sits at the sheet's foot, or below the calendar. Ticking guests swaps only the actions, for the count, a clear button, Remove, and either Schedule, when every ticked guest is waiting, or Send, when every one has a draft ready. The search box gives way first, and the row never wraps or changes height.

Below lg, search sits above the list, with Filter and Sort as icon buttons and the view beneath it. Both rows are on white, edge to edge, joined to the list or calendar under them. Organisers' buttons sit in one plain paper bar with a top hairline, fixed to the bottom of the screen: Select (outline, list only) and Invite guest (primary). Select, or a guest's own menu, starts a mode where the whole row is the control: no checkbox shows, a selected row is filled edge to edge with `selection`, its fields become plain text, and nothing on it moves. The bottom bar then holds Cancel at the far left and, once someone is selected, Remove with Schedule or Send at the right, while the Filter row shows the count and sticks under the event bar. Toasts sit 12px above the bottom bar wherever it shows.

The guest booking calendar is the same grid, toolbar and headings, filled with the teams' tint where a time is free and mist-grey where it isn't. From sm it is a rounded box in the guest card with every date in a strip above it, and the page scrolls. Each date there has a solid cobalt dot when it has free times, or a small cobalt tick once the guest has picked some. On phones the dots and ticks move into the week row. Its headings read "Mon 11" too; dates written out in text stay DD/MM.

Where an event verifies emails, booking opens with the email field alone, with Get code, the step's one primary action, on the right of its input on phones too. Once the code is sent, it takes the email's place, with no box around it: the heading becomes Check your email, the muted line under it says where the code went, with Change, and six boxes in two groups of three (48px, 40px on phones, with 20px digits) take the code and check it at the last digit, with no button. Send a new code is in the muted lines below. Verified, the heading is Your details again, the email is plain text with a small slate tick, Verified and, at the row's right end, Change, and the rest of the details and Next appear. Change and Send a new code are ink, underlined link buttons that sit in text like the privacy policy link, with no height or padding of their own. From there the draft saves itself: no save button, only a quiet line under the steps saying it is saved. Other events have no drafts.

After booking, the guest's own page is the review step kept: the same card and header, three step bars (Times sent, Meeting ready, Confirmed), the status, then what they sent as sections split by hairlines, with an ink, underlined Edit link button (`LinkButton`, the same as Change) beside each part that can change. Edit opens that one booking step with Back and Save. Answers are one row with a chevron, opening a page of their own, laid out exactly as organisers see them (`AnswerGroups`); the form that edits them splits its sections with hairlines. The review step uses the same rows. Once a meeting is sent, its date and time lead at 20px, above the zone and place as icon lines, and Accept meeting is the one primary button. Cancel booking is always a ghost button. A page with nothing to show puts its short message in the same card, never in a dashed box.

Breakpoints are Tailwind's defaults: sm 640px, md 768px, lg 1024px.

## Elevation & Depth

Near-flat. Depth comes from hairline borders and the 1px ink-at-10% ring on cards, plus shadcn Vega's extra-small shadow on cards, outline buttons, inputs and outline toggles. Nothing lifts on hover; buttons press down 1px on active. Menus and popovers use shadcn's own popover treatment.

### Named Rules

**The Hairline Rule.** Separate with hairlines, not shadows or background grids. The only shadow is Vega's extra-small one; there are no exceptions.

**The Frame (public pages only).** The landing page and sign in sit in a column (`PageFrame`) framed by hairline rails (12px from the viewport edge on phones, 24px from sm, max 72rem). Section boundaries are hairlines that run the full viewport width, with a small muted plus where each meets a rail (`FrameDivider`, `FrameCross`). Inside a section, cells split with inset hairlines; figures sit directly on white, drawn in the same hairlines. Sign in puts its card on a mist cell between two full-width dividers. Signed-in app screens (My events onward) do not use the frame: they keep a plain bar with a bottom hairline, and white sheets on grey. Lines only: never a ruled or dotted background pattern.

## Shapes

Gently curved, from a 10px base radius: 6px on slot blocks, 8px on buttons, inputs, toggles and list rows, 14px on cards and the empty state. Where the browser supports `corner-shape`, corners are Apple-style squircles instead, from a 20px base (12px, 16px and 28px in place of 6px, 8px and 14px), because a squircle looks sharper than a circular corner of the same radius. Both are set in `globals.css`. Team lanes, swatches and badges are fully rounded and stay truly round. The logo mark is an ink tile (6.5px corners on 24px) holding two white slots: a faint open one above a solid blocked one.

## Components

All components are shadcn Vega (base-ui) from `packages/ui`; app code composes and sizes them but does not hand-roll primitives.

### Buttons

- **Shape:** gently curved (8px).
- **Primary:** cobalt fill, white label at 500; 44px tall with 20px sides for hero calls to action, 40px for in-app and form submits, 36px in the bar.
- **Hover / Focus:** hover drops the cobalt to 80%; focus shows a 3px ring of cobalt at 50%; active nudges down 1px.
- **Outline:** paper with hairline border and extra-small shadow; hovers to mist. Used as the secondary hero action and "Try again".
- **Ghost:** no border; hovers to mist. Used for "Sign in" and the account menu trigger.

### Chips (badges and team toggles)

- **Badges:** 20px pills, 12px label. Status reads by fill, never team hue: cobalt for "Taking bookings", outline for "Not open yet" and roles, mist for "Closed".
- **Guest status:** an outline badge in slate with a small icon. Only two icons carry colour: a solid cobalt tick for Confirmed and a destructive-red alert for No slot found.
- **Team toggles:** outline toggles in a multi-select group, each with a 10px team swatch. Unpressed: slate text, swatch at 30%. Pressed: the team's tint fill, ink text, border ink at 40%.
- **Team dots and interviewer tags:** in the schedule, a guest's teams are 10px swatch dots beside their name, named on hover. Each interviewer is a rounded tag in the tint of the team they cover (mist for All or past four teams); an empty seat is a blank tag with a dashed outline. Rooms and times are plain text.
- **Warnings:** a busy room shows a small destructive-red triangle icon inside its chip and turns the chip's text red; a busy interviewer's team dot becomes a destructive-red clock and their name turns red. Setup still to do uses warning yellow, never amber: amber is a team.

### Cards / Containers

- **Corner Style:** 14px.
- **Background:** paper with a 1px ink-at-10% ring and extra-small shadow.
- **Internal Padding:** 24px default; header and footer separated by hairlines where the card holds a grid.
- **Banners** (`Banner`): one colour throughout, with the cards' radius: a light tint behind, the outline and words in the colour, and a solid button. Warning yellow for setup still to do, destructive red for deleting an event. The availability reminder is as wide as the page under it, and on phones runs edge to edge under the tabs.
- **Sheets on grey:** My events, Create an event and every event tab sit on `ground`, and their content is a white sheet, never controls or a small box loose on the grey. Responses and settings are each one sheet in the usual column, growing to fill the screen under the event bar and any banner, however little is in it. Responses is headed by its title, with its toolbar, table or calendar and footer inside; settings holds its nav on the left behind a hairline and the page on the right, headed by its title, its sections split by hairlines and its save buttons at the foot. Availability is its panel, just as tall. With no guests, Responses keeps every control and centres an icon, a line on what to do next and at most one button in the space left. Create an event, the Form tab's sections and a guest's response are 42rem sheets with 32px sides, the guest card's own measure. Tables and calendars inside a sheet are flat and run to its edges: never a card inside a card. Phones run the sheets edge to edge, with the responses tools on the grey above the list. No rails or pluses: those stay on public pages.
- **Not used here:** what an event's format rules out (rooms online, video calls in person) stays on its settings page, inert under a mist tint and a small blur, with a centred notice over it that says why and links to the format.
- **Quiet containers:** the login page and the closing band sit on mist (40–50%), never on a grid pattern.

### Inputs / Fields

- **Style:** paper, input-stroke border, 8px radius, 40px tall in forms, 16px text on phones and 14px from md.
- **Focus:** cobalt border plus 3px ring of cobalt at 50%.
- **Error:** destructive border and ring at 20%, message below in destructive red; form-level errors use a destructive Alert.

### Navigation

- **Style:** wordmark at left linking home; actions at right as ghost and primary buttons. "Start an event" in the bar appears from sm; on phones it lives in the hero. The app bar carries the account menu (ghost trigger showing the user's small avatar and name; dropdown with their avatar, name and email, then "My events", "Account" and "Settings", a separator and "Sign out", each item with an icon). In an event's bar on phones, the trigger is the avatar alone.

### Lists

- **Event rows:** hairline rows across the My events sheet: the name at 600 with its status badge beside it (a dot and a small line under it on phones), a tabular meta line joined by middots, then the person's role and a chevron at the end.
- **Connector rows:** the service's own full-colour logo in a small white hairline tile, its name and description, then one outline button on the right ("Connect"). Brand logos keep their own colours; this is the one exception to the Team Colour Rule on app screens. The "Where people join" options carry the same tile and Connect button inside the option, beside its label.
- **Data table (responses, from lg):** a 14px-cornered hairline box with a mist heading row, hairlines between rows and ticked rows filled with mist. Below it, the count and time zone sit on the left; rows per page, "Page 1 of 3" and first, previous, next and last buttons on the right.
- **A guest's response:** one card on the grey page, split by hairlines into a bar (the way back, and previous and next guest), who they are, with their status and, for organisers, the same menu as in the list, then Times and Answers, which are grouped under the form's section titles. Labels and questions sit muted in the left third with what the guest gave in ink beside them; phones stack the two.
- **Loading:** content that is on its way is always a skeleton shaped like what replaces it (list rows in the same Item shape), never a spinner or an empty state. Spinners are only for an action in progress: a pressed button, or handing over to Google or Microsoft.
- **Dialogs:** 32rem wide from sm, 20rem on phones (`MODAL_WIDTH`). Share, Collaborators and Invite guest are `ResponsiveDialog`s, which a phone shows as a sheet from the bottom of the screen.
- **Phone lists are line items, not cards.** Below md (768px), a list of things (events, guests, settings pages, connectors) runs edge to edge: full-bleed past the gutter, a hairline above and below, hairlines between rows, no rounded box, no card around each row, and row icons hidden, to give the content the whole width. Connector rows are the exception: their logos stay, because they are how people recognise the service. From md up the same rows may become separate outline cards in a 12px-gap stack; inside a settings card they stay hairline rows. The switch is styling only; desktop does not change when a phone layout does.

### Booking Preview (hero)

The real guest booking page's header and grid (GuestCard, BookingHeader, GridLegend and AvailabilityGrid, without SlotPicker's instructions, paging or picked list, so the hero stays short) rendered with a made-up event and a three-hour sample window, inside a plain browser frame: a hairline-bordered rounded box, three muted dots and the page's path in a muted pill, the card on mist. It is `aria-hidden` and `inert`, so its controls never take focus, and a caption says the event is a sample. It shows the product as it is instead of a drawing of it.

### Role Marks

Each role on the landing page is headed by a tiny mark in the timetable's language: two cobalt slots side by side for organisers (meetings sent together), one team lane for hosts, one cobalt slot for guests.

### Motion

Motion says what changed or where something lies. It takes 200 to 320ms with the `ease-settle` curve, and never bounces. Nothing lifts on hover, and nothing plays just because a page opened.

- **Between pages:** the new page fades in over the old one in 180ms, so whatever the pages share never dims. The app bar stays still, and the line under the event tabs glides, and on a phone the pages slide the way the tabs lie. On a phone, an event's settings pages slide in from the right over the list and back out, and the row's title grows into the page's heading.
- **Steps and dialog views:** `StepSlide` brings each in from the side it lies on. `SmoothHeight` resizes the dialog around it.
- **Weeks:** a phone scrolls through the days without stopping at a week's edge. On a wide screen the new week slides in while the times stay still.
- **Lists:** `useListMotion` fades new rows in and lets the rest glide to their new places.
- **Landing page:** the sample's picked times are marked one by one the first time they scroll into view, the page's only staged moment.
- **Painting time:** a dragged block is a paler cobalt (`painting`) and sets to solid when let go.
- **Reduced motion:** page changes only fade, and everything else is instant.

## Do's and Don'ts

### Do:

- **Do** use only shadcn Vega components from `packages/ui`, sized and composed with utilities.
- **Do** reserve the four team hues for teams, and give each team one hue for lanes, swatch and tinted toggle.
- **Do** mark bookable or sent slots as solid cobalt blocks with white tabular times; drafts as dashed outlines.
- **Do** name the time zone of times on guest pages and in emails, and on signed-in event screens when it differs from the viewer's own, and write dates as DD/MM/YYYY unless the signed-in person chose another format.
- **Do** set Archivo semibold with negative tracking (-0.02em to -0.035em) for headings and tabular figures for every time.
- **Don't** put grid-line patterns behind pages or containers; use mist and hairlines.
- **Do** write UI copy in British spelling.
- **Do** show lists on phones as edge-to-edge line items divided by hairlines, never as cards or a boxed list.

### Don't:

- **Don't** use a team hue for status, links, emphasis or decoration; status badges are cobalt, outline or mist.
- **Don't** tint a bookable slot with a team colour.
- **Don't** add a second accent beside cobalt, or a brand gradient.
- **Don't** add shadows beyond Vega's extra-small one, or lift elements on hover.
- **Don't** ship the dark theme: it is light only until dark team tokens are designed.
- **Don't** show 12-hour times to guests or in emails, only to signed-in people who chose them, and never show guests a time without its zone.
