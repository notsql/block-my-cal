import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { FrameDivider } from "@/components/frame-divider";
import { PageFrame } from "@/components/page-frame";
import { Wordmark } from "@/components/wordmark";

// The framed, centred stage that sign-in and invitation cards stand on.
export const AuthFrame = ({ children }: { children: ReactNode }) => (
  <PageFrame>
    <header className="flex h-16 items-center px-4 sm:px-8">
      <Link to="/">
        <Wordmark />
      </Link>
    </header>
    <FrameDivider />
    <main className="bg-muted/50 flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:items-center sm:px-8 sm:py-16">
      {children}
    </main>
    <FrameDivider />
    <div aria-hidden="true" className="h-8" />
  </PageFrame>
);
