---
name: Block My Cal
description: Many-to-many interview scheduling, drawn as a module timetable where team availability overlaps into bookable slots.
colors:
  cobalt: "oklch(0.5 0.19 258)"
  ink: "oklch(0.2 0.012 265)"
  ink-on: "oklch(0.99 0 0)"
  paper: "oklch(1 0 0)"
  mist: "oklch(0.965 0.004 260)"
  slate-muted: "oklch(0.48 0.012 265)"
  hairline: "oklch(0.91 0.006 260)"
  input-stroke: "oklch(0.87 0.008 260)"
  grid-line: "oklch(0.94 0.005 260)"
  selection: "oklch(0.9 0.06 258)"
  destructive: "oklch(0.55 0.21 27)"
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
  hour-row-mobile: "36px"
  hour-row: "48px"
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

# Design System: Block My Cal

## Overview

**Creative North Star: "The Resolved Timetable"**

Block My Cal looks like a university module timetable after the clash has been sorted out. Everything sits on plain white, separated by hairlines; type is one cool ink, and every decisive mark (primary actions, focus, the bookable slot) is one cobalt. Otherwise the only colour on screen is a team: thin rounded lanes in green, amber, teal and rose show who is free, and where every chosen team overlaps, a solid cobalt block with white tabular time marks the bookable slot. The product's mechanism is the picture.

The system is shadcn's Vega style on base-ui, used as shipped and tuned rather than replaced: one cobalt primary, hairline borders, gently curved corners, a near-flat surface. Density is calm on persuasion surfaces (wide margins, 4.5rem display headline) and plain on operating surfaces (a 56rem column, outlined rows, badges). The world is light only for now.

Archivo, a single variable grotesque, carries everything: tightly tracked at display sizes, plain at body, tabular wherever a time or date appears.

**Key Characteristics:**

- White paper, cool-grey grid lines (the timetable ruling recurs as a background on the login screen, the empty state and the closing band).
- One ink for type; one cobalt for primary actions, focus and bookable slots.
- Colour only ever means a team.
- Archivo throughout; negative tracking on display; tabular figures for times.
- shadcn Vega components only; near-flat, hairline-bordered surfaces.
- Times 24-hour, dates DD/MM/YYYY, the time zone always named.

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
- **Hairline** (`hairline`): every border and divider.
- **Input Stroke** (`input-stroke`): input and outline-toggle borders, a step darker than hairline.
- **Grid Line** (`grid-line`): the hour ruling inside timetable figures (role sketches, and later the availability grid). Never a page background.
- **Selection** (`selection`): text selection fill.
- **Destructive Red** (`destructive`): form errors and destructive alerts only, applied at 10% fill with red text.

### Named Rules

**The Team Colour Rule.** Apart from cobalt, colour only ever means a team. Cobalt means "act here" or "bookable"; status, emphasis and decoration are ink, cobalt, slate or mist; any other hue appearing outside a team is a bug.

**The Cobalt Slot Rule.** A bookable or sent slot is a solid cobalt block with a white tabular time. Drafts are dashed outlines; unpicked options are hairline outlines. Slots are never tinted a team colour.

## Typography

**Display Font:** Archivo (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Archivo
**Label/Mono Font:** Archivo with tabular figures

**Character:** One variable grotesque, self-hosted (latin and latin-ext, weights 100 to 900). Semibold with tight negative tracking gives the headlines a printed-timetable firmness; body stays at regular weight and relaxed leading.

### Hierarchy

- **Display** (600, 2.25rem on phones, 3.75rem from sm; leading 1.02; tracking -0.035em; balanced): the landing hero headline only.
- **Headline** (600, 1.875rem to 2.25rem, 3rem for the closing band; tracking -0.025em; balanced): landing section heads.
- **Page title** (600, 1.875rem to 2.25rem; tracking -0.02em): app page h1 ("My events"); 1.5rem on the login card.
- **Title** (600, 1rem to 1.125rem): card titles, event names, role names.
- **Body** (400, 1rem, 1.125rem for ledes from sm; leading 1.625; muted slate; pretty wrapping): ledes and descriptions, kept under 42rem.
- **Label** (500, 0.875rem): buttons, toggles, status lines, form labels.
- **Time** (500, 0.6875rem to 0.75rem, tabular): slot times, hour labels, legends, date ranges.
- **Wordmark** (600, 16px, tracking -0.02em) beside the 24px logo mark.

### Named Rules

**The Tabular Time Rule.** Every time and date is set with tabular figures, times as 24-hour `HH:MM`, dates as `DD/MM/YYYY`, and any surface showing times names its zone (e.g. "Times in SGT (GMT+8)").

## Layout

Marketing surfaces use a 72rem centred column; signed-in app surfaces use a 56rem column. Horizontal gutters are 20px on phones and 32px from sm (640px). The bar is 64px tall on public pages and 56px with a bottom hairline in the app.

The landing hero is a two-column grid from lg (headline, lede and actions on the left; the product glimpse on a slightly wider right column, vertically centred); below lg the glimpse follows the actions. Sections are separated by 96px (128px from sm) of space or by hairline rules; the "how it works" list is a definition list ruled top and bottom, three columns from sm (10rem role, flexible description, 18rem sketch).

The timetable grid is a 2.75rem (3.5rem from sm) hour gutter plus five equal day columns; hour rows are 36px on phones and 48px from sm. Team lanes are 3px wide on a 5px step on phones, 5px on an 8px step from sm, with the slot block filling the rest of the column.

Breakpoints are Tailwind's defaults: sm 640px, md 768px, lg 1024px.

## Elevation & Depth

Near-flat. Depth comes from hairline borders and the 1px ink-at-10% ring on cards, plus shadcn Vega's extra-small shadow on cards, outline buttons, inputs and outline toggles. Nothing lifts on hover; buttons press down 1px on active. Menus and popovers use shadcn's own popover treatment.

### Named Rules

**The Hairline Rule.** Separate with hairlines, not shadows or background grids. The only shadow is Vega's extra-small one (the hero glimpse's soft drop shadows are the single exception).

**The Frame (public pages only).** The landing page and sign in sit in a column (`PageFrame`) framed by hairline rails (12px from the viewport edge on phones, 24px from sm, max 72rem). Section boundaries are hairlines that run the full viewport width, with a small muted plus where each meets a rail (`FrameDivider`, `FrameCross`). Inside a section, cells split with inset hairlines, and figure cells (the product glimpse, the role sketches) sit on mist (`bg-muted/50`) so the white product pictures lift off them. Sign in puts its card on a mist cell between two full-width dividers. Signed-in app screens (My events onward) do not use the frame: they keep a plain bar with a bottom hairline, a 56rem column, outline rows and a rounded empty state. Lines only: never a ruled or dotted background pattern.

## Shapes

Gently curved, from a 10px base radius: 6px on slot blocks and sketch blocks, 8px on buttons, inputs, toggles and list rows, 10px on small framed figures (role sketches), 14px on cards and the empty state. Team lanes, swatches and badges are fully rounded. The logo mark is an ink tile (6.5px corners on 24px) holding two white slots: a faint open one above a solid blocked one.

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
- **Team toggles:** outline toggles in a multi-select group, each with a 10px team swatch. Unpressed: slate text, swatch at 30%. Pressed: the team's tint fill, ink text, border ink at 40%.
- **Team dots and interviewer tags:** in the schedule, a guest's teams are 10px swatch dots beside their name, named on hover. Each interviewer is a rounded tag in the tint of the team they cover (mist for All or past four teams); an empty seat is a blank tag with a dashed outline. Rooms and times are plain text.
- **Warnings:** a busy room shows a small destructive-red triangle icon inside its chip and turns the chip's text red; a busy interviewer's team dot becomes a destructive-red clock and their name turns red. Never amber: amber is a team.

### Cards / Containers

- **Corner Style:** 14px.
- **Background:** paper with a 1px ink-at-10% ring and extra-small shadow.
- **Internal Padding:** 24px default; header and footer separated by hairlines where the card holds a grid.
- **Quiet containers:** the login page, the empty events state and the closing band sit on mist (40–50%), never on a grid pattern.

### Inputs / Fields

- **Style:** paper, input-stroke border, 8px radius, 40px tall in forms, 16px text on phones and 14px from md.
- **Focus:** cobalt border plus 3px ring of cobalt at 50%.
- **Error:** destructive border and ring at 20%, message below in destructive red; form-level errors use a destructive Alert.

### Navigation

- **Style:** wordmark at left linking home; actions at right as ghost and primary buttons. "Start an event" in the bar appears from sm; on phones it lives in the hero. The app bar carries the account menu (ghost trigger showing the user's name, dropdown with email and "Sign out").

### Lists

- **Event rows:** outline Items (8px radius, hairline border, 16px padding) in a 12px-gap group; title at 600, a tabular meta line joined by middots, badges at the end.
- **Loading:** skeleton rows in the same Item shape.

### Product Glimpse (hero)

A still, inert picture of the real product inside a labelled `figure`: the organiser's Meetings screen (a shadcn Card with the event name, tabs, "3 drafts ready to send", a Send button, and rows of guest, team dots, DD/MM time and a Draft/Sent/Accepted badge) with the guest's booking page in an ink phone frame overlapping its lower right. Both carry soft ink-tinted drop shadows, the only shadows on the page. Status badges sit on the row's second line so the phone never hides them. A muted caption says the event is a sample and the names are made up. It is `aria-hidden` and `inert`, so its controls never take focus.

### Module Timetable (signature)

Three-hour slices of an hour-ruled grid (role sketches) explain each role on the landing page: a dashed draft block and an ink sent block for organisers, a single team lane matching its "Free" label for hosts, and ink picked slots for guests. The full week grid returns as the working availability and booking screens. Under reduced motion every transition and animation collapses to instant.

## Do's and Don'ts

### Do:

- **Do** use only shadcn Vega components from `packages/ui`, sized and composed with utilities.
- **Do** reserve the four team hues for teams, and give each team one hue for lanes, swatch and tinted toggle.
- **Do** mark bookable or sent slots as solid cobalt blocks with white tabular 24-hour times; drafts as dashed outlines.
- **Do** name the event's time zone on any surface that shows times, and write dates as DD/MM/YYYY.
- **Do** set Archivo semibold with negative tracking (-0.02em to -0.035em) for headings and tabular figures for every time.
- **Don't** put grid-line patterns behind pages or containers; use mist and hairlines.
- **Do** write UI copy in British spelling.

### Don't:

- **Don't** use a team hue for status, links, emphasis or decoration; status badges are cobalt, outline or mist.
- **Don't** tint a bookable slot with a team colour.
- **Don't** add a second accent beside cobalt, or a brand gradient.
- **Don't** add shadows beyond Vega's extra-small one, or lift elements on hover.
- **Don't** ship the dark theme: it is light only until dark team tokens are designed.
- **Don't** show 12-hour times or a time without its zone.
