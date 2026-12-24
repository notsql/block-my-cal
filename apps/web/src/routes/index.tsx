import { buttonVariants } from "@bmc/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bmc/ui/components/table";
import { cn } from "@bmc/ui/lib/utils";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";

import { FrameDivider } from "@/components/frame-divider";
import { PageFrame } from "@/components/page-frame";
import { SiteFooter } from "@/components/site-footer";
import { Wordmark } from "@/components/wordmark";
import { AuthMode } from "@/lib/auth-mode";
import { publicPageHead } from "@/lib/page-head";

import { BookingPreview } from "./-components/booking-preview";
import { RoleMark, RoleMarkKind } from "./-components/role-mark";
import { WEBSITE_JSON_LD } from "./-components/website-json-ld";

const ROLES = [
  {
    role: "Organisers",
    mark: RoleMarkKind.Organiser,
    does: "Set up teams and rooms, then share two links: an invite for hosts and a booking page for guests. Send drafted meetings one at a time or in bulk; nothing reaches a guest until someone sends it.",
  },
  {
    role: "Hosts",
    mark: RoleMarkKind.Host,
    does: "Join free from their invite, mark the hours they can interview, and see the meetings they are on. That is all they need to learn.",
  },
  {
    role: "Guests",
    mark: RoleMarkKind.Guest,
    does: "No account. They pick their teams and every time that works, then accept the meeting they are sent.",
  },
];

const COMPARISON = [
  {
    usual: "Availability collected in a form, then matched by hand.",
    notcal:
      "Guests are only offered times when every team they picked has interviewers free.",
  },
  {
    usual: "Invites typed out one by one.",
    notcal: "Drafted meetings sent together, in bulk.",
  },
  {
    usual: "Reschedules chased over email.",
    notcal: "Guests change their times, accept or cancel from their own link.",
  },
  {
    usual: "A spreadsheet kept up to date by hand.",
    notcal: "A Google Sheet that updates itself.",
  },
];

const TOOLS = [
  {
    tool: "Google Calendar",
    does: "Sent meetings go on the organiser's calendar, with the panel and the guest invited.",
  },
  {
    tool: "Google Sheets",
    does: "Guests and meetings are copied into a sheet you pick and kept up to date. Edits in the sheet are not read back.",
  },
  {
    tool: "Any calendar",
    does: "Guests add their meeting to Google Calendar, Outlook or Apple Calendar from their booking page.",
  },
];

const startClasses = cn(buttonVariants(), "h-11 px-5 text-sm");
const sectionHead =
  "max-w-2xl px-4 py-12 text-3xl font-semibold tracking-tight text-balance sm:px-8 sm:py-16 sm:text-4xl";
const bandHead =
  "max-w-2xl px-4 py-10 text-2xl font-semibold tracking-tight text-balance sm:px-8 sm:py-12 sm:text-3xl";

const HomePage = () => (
  <PageFrame>
    <header className="flex h-16 items-center justify-between px-4 sm:px-8">
      <Link to="/">
        <Wordmark />
      </Link>
      <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
        <Link
          className={cn(
            buttonVariants({ variant: "ghost" }),
            "h-9 px-3 text-sm"
          )}
          to="/login"
        >
          Sign in
        </Link>
        <Link
          className={cn(
            buttonVariants(),
            "hidden h-9 px-3 text-sm sm:inline-flex"
          )}
          search={{ mode: AuthMode.SignUp }}
          to="/login"
        >
          Start an event
        </Link>
      </nav>
    </header>

    <FrameDivider />

    <main className="flex-1">
      <section className="flex flex-col items-center gap-10 px-4 pt-12 pb-10 sm:gap-12 sm:px-8 sm:pt-16 sm:pb-12">
        <div className="flex max-w-4xl flex-col items-center gap-5 text-center">
          <h1 className="text-4xl leading-none font-semibold tracking-tight text-balance sm:text-6xl">
            Interview panels, without the spreadsheet.
          </h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed text-pretty sm:text-lg">
            Interview scheduling for recruitment rounds. Guests tick the teams
            they are applying to and pick every time that suits them. Hosts mark
            when they are free. You check the drafts and send, and the meeting
            lands in everyone's calendar.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              className={startClasses}
              search={{ mode: AuthMode.SignUp }}
              to="/login"
            >
              Start an event
            </Link>
            <a
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-11 px-5 text-sm"
              )}
              href="#how-it-works"
            >
              How it works
            </a>
          </div>
          <p className="text-muted-foreground text-sm text-pretty">
            Hosts join free. Guests need no account: if you have a booking link,
            just open it.
          </p>
        </div>
        <div className="w-full max-w-3xl">
          <BookingPreview />
        </div>
      </section>

      <FrameDivider />

      <section className="scroll-mt-4" id="how-it-works">
        <h2 className={sectionHead}>Three roles. Two links.</h2>
        <dl className="grid divide-y border-t lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {ROLES.map((item) => (
            <div
              className="flex flex-col gap-4 px-4 py-8 sm:px-8 sm:py-10"
              key={item.role}
            >
              <dt className="flex items-center gap-3 text-lg font-semibold">
                <RoleMark kind={item.mark} />
                {item.role}
              </dt>
              <dd className="text-muted-foreground text-base leading-relaxed text-pretty sm:text-lg">
                {item.does}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <FrameDivider />

      <section>
        <h2 className={bandHead}>Why not just Forms and a sheet?</h2>
        <Table className="table-fixed border-t text-base">
          <TableHeader className="max-sm:sr-only">
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-muted-foreground h-auto w-2/5 px-4 py-4 font-medium sm:px-8">
                The usual way
              </TableHead>
              <TableHead className="h-auto border-l px-4 py-4 font-semibold sm:px-8">
                With notcal
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {COMPARISON.map((row) => (
              <TableRow
                className="hover:bg-transparent max-sm:flex max-sm:flex-col"
                key={row.usual}
              >
                <TableCell className="text-muted-foreground px-4 pt-6 pb-1 align-top text-sm leading-relaxed text-pretty whitespace-normal sm:px-8 sm:py-8 sm:text-base">
                  {row.usual}
                </TableCell>
                <TableCell className="px-4 pb-6 align-top whitespace-normal sm:border-l sm:px-8 sm:py-8">
                  <span className="flex items-start gap-3">
                    <CheckIcon
                      aria-hidden="true"
                      className="text-muted-foreground mt-1 size-5 shrink-0"
                    />
                    <span className="text-lg leading-relaxed font-medium text-pretty sm:text-xl">
                      {row.notcal}
                    </span>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <FrameDivider />

      <section>
        <h2 className={bandHead}>Works with what you already use</h2>
        <dl className="grid divide-y border-t lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {TOOLS.map((item) => (
            <div className="flex flex-col" key={item.tool}>
              <dt className="px-4 pt-8 text-lg font-semibold sm:px-8 sm:pt-10">
                {item.tool}
              </dt>
              <dd className="text-muted-foreground px-4 pt-3 pb-8 text-base leading-relaxed text-pretty sm:px-8 sm:pb-10">
                {item.does}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <FrameDivider />

      <section className="flex flex-col items-start gap-8 px-4 py-20 sm:px-8 sm:py-28 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex max-w-2xl flex-col gap-4">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            Run your next recruitment round here.
          </h2>
          <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
            Set up your teams, share the two links, and send meetings as guests
            book. Volunteers never need a paid seat.
          </p>
        </div>
        <Link
          className={startClasses}
          search={{ mode: AuthMode.SignUp }}
          to="/login"
        >
          Start an event
        </Link>
      </section>
    </main>

    <FrameDivider />

    <SiteFooter />
  </PageFrame>
);

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => {
    const { meta, links } = publicPageHead({
      title: "notcal: interview scheduling for recruitment rounds",
      description:
        "Interview scheduling for recruitment rounds. Guests pick every time that suits them, hosts mark when they are free, and you send the meetings.",
      path: "/",
    });

    return { meta: [...meta, WEBSITE_JSON_LD], links };
  },
});
