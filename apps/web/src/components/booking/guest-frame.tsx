import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { FrameDivider } from "@/components/frame-divider";
import { PageFrame } from "@/components/page-frame";
import { Wordmark } from "@/components/wordmark";

// The pages guests reach from a link: no sign-in, one card in the public frame.
export const GuestFrame = ({ children }: { children: ReactNode }) => (
  <PageFrame>
    <header className="flex h-16 items-center px-4 sm:px-8">
      <Link to="/">
        <Wordmark />
      </Link>
    </header>
    <FrameDivider />
    <main className="bg-muted/50 flex flex-1 justify-center px-4 pt-8 pb-16 sm:px-8 sm:py-16">
      {children}
    </main>
    <FrameDivider />
    <div aria-hidden="true" className="h-8" />
  </PageFrame>
);
