import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { createFileRoute, Link } from "@tanstack/react-router";

import { FrameDivider } from "@/components/frame-divider";
import { PageFrame } from "@/components/page-frame";
import { Wordmark } from "@/components/wordmark";
import { AuthMode } from "@/lib/auth-mode";

import { ProductGlimpse } from "./-components/product-glimpse";
import { RoleSketch } from "./-components/role-sketch";
import { SketchKind } from "./-components/role-sketch-grid";

const ROLES = [
  {
    role: "Organisers",
    sketch: SketchKind.Organiser,
    does: "Set up teams and share two links. Every meeting arrives as a draft; nothing reaches a guest until you or a host send it.",
  },
  {
    role: "Hosts",
    sketch: SketchKind.Host,
    does: "Join free from their invite and mark the hours they can interview. That is all they need to learn.",
  },
  {
    role: "Guests",
    sketch: SketchKind.Guest,
    does: "No account. They pick their teams and every slot that works, and hear back once you send the meeting.",
  },
];

const startClasses = cn(buttonVariants(), "h-11 px-5 text-sm");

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
      <section className="grid lg:grid-cols-2">
        <div className="flex flex-col justify-center gap-6 px-4 py-12 sm:px-8 sm:py-20">
          <h1 className="text-4xl leading-none font-semibold tracking-tight text-balance sm:text-6xl">
            Interview panels, without the spreadsheet.
          </h1>
          <p className="text-muted-foreground max-w-xl text-base leading-relaxed text-pretty sm:text-lg">
            Hosts mark when they are free. Guests choose from the slots where
            every team they picked can sit on the panel. You check the drafts
            and send.
          </p>
          <div className="flex flex-wrap gap-3">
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
        </div>
        <div className="bg-muted/50 border-t px-4 py-10 sm:px-10 sm:py-14 lg:border-t-0 lg:border-l">
          <ProductGlimpse />
        </div>
      </section>

      <FrameDivider />

      <section className="scroll-mt-4" id="how-it-works">
        <h2 className="max-w-2xl px-4 py-12 text-3xl font-semibold tracking-tight text-balance sm:px-8 sm:py-16 sm:text-4xl">
          Three roles. Two links.
        </h2>
        <dl className="divide-y border-t">
          {ROLES.map((item) => (
            <div
              className="grid sm:grid-cols-4 lg:grid-cols-12"
              key={item.role}
            >
              <dt className="px-4 pt-8 text-lg font-semibold sm:col-span-1 sm:px-8 sm:py-10 lg:col-span-2">
                {item.role}
              </dt>
              <dd className="text-muted-foreground px-4 pt-2 pb-6 text-base leading-relaxed sm:col-span-3 sm:border-l sm:px-8 sm:py-10 sm:text-lg lg:col-span-6">
                {item.does}
              </dd>
              <dd className="bg-muted/50 flex items-center border-t px-4 py-6 sm:col-span-4 sm:px-8 lg:col-span-4 lg:border-t-0 lg:border-l">
                <RoleSketch kind={item.sketch} />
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
            Hosts join free, so volunteers never need a paid seat. Guests need
            no account, just the link.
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

    <footer className="text-muted-foreground flex flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <Wordmark className="text-foreground" />
      <p>Interview scheduling for recruitment rounds.</p>
    </footer>
  </PageFrame>
);

export const Route = createFileRoute("/")({
  component: HomePage,
});
