import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { FrameDivider } from "@/components/frame-divider";
import { PageFrame } from "@/components/page-frame";
import { SiteFooter } from "@/components/site-footer";
import { Wordmark } from "@/components/wordmark";

export const LEGAL_CONTACT = "dev@notdns.me";

export const proseLink =
  "text-foreground font-medium underline underline-offset-4 hover:decoration-2";

export const ContactLink = () => (
  <a className={proseLink} href={`mailto:${LEGAL_CONTACT}`}>
    {LEGAL_CONTACT}
  </a>
);

export const LegalList = ({ children }: { children: ReactNode }) => (
  <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>
);

export interface LegalSection {
  body: ReactNode;
  heading: string;
  id: string;
}

interface LegalPageProps {
  sections: LegalSection[];
  summary: string;
  title: string;
  updated: string;
}

// The long-form reading page the privacy policy and terms share.
export const LegalPage = ({
  title,
  updated,
  summary,
  sections,
}: LegalPageProps) => (
  <PageFrame>
    <header className="flex h-16 items-center justify-between px-4 sm:px-8">
      <Link to="/">
        <Wordmark />
      </Link>
      <Link
        className={cn(buttonVariants({ variant: "ghost" }), "h-9 px-3 text-sm")}
        to="/login"
      >
        Sign in
      </Link>
    </header>

    <FrameDivider />

    <main className="flex-1">
      <div className="flex flex-col gap-4 px-4 py-12 sm:px-8 sm:py-16">
        <h1 className="text-4xl leading-none font-semibold tracking-tight text-balance sm:text-5xl">
          {title}
        </h1>
        <p className="text-muted-foreground text-sm tabular-nums">
          Last updated {updated}
        </p>
        <p className="text-muted-foreground max-w-2xl text-base leading-relaxed text-pretty sm:text-lg">
          {summary}
        </p>
      </div>

      <FrameDivider />

      <div className="lg:grid lg:grid-cols-12">
        <nav
          aria-label="On this page"
          className="border-b px-4 py-8 sm:px-8 lg:col-span-3 lg:border-r lg:border-b-0"
        >
          <ol className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm lg:sticky lg:top-8 lg:flex lg:flex-col">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  className="text-muted-foreground hover:text-foreground underline-offset-4 transition-colors hover:underline"
                  href={`#${section.id}`}
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="flex flex-col gap-12 px-4 py-10 sm:px-8 sm:py-12 lg:col-span-9 lg:px-12">
          {sections.map((section) => (
            <section
              aria-labelledby={section.id}
              className="flex max-w-prose flex-col gap-4"
              key={section.id}
            >
              <h2
                className="scroll-mt-8 text-xl font-semibold tracking-tight text-balance"
                id={section.id}
              >
                {section.heading}
              </h2>
              <div className="flex flex-col gap-4 text-base leading-relaxed text-pretty">
                {section.body}
              </div>
            </section>
          ))}
        </article>
      </div>
    </main>

    <FrameDivider />

    <SiteFooter />
  </PageFrame>
);
