import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Wordmark } from "@/components/wordmark";

// `children` is the account menu, or its outline.
export const AppHeader = ({ children }: { children: ReactNode }) => (
  <header className="bg-background view-transition-app-bar border-b">
    <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-5 sm:px-8">
      <Link to="/events">
        <Wordmark />
      </Link>
      {/* Pulled out by its padding, so the name lines up with the page's edge. */}
      <div className="-mr-3">{children}</div>
    </div>
  </header>
);
