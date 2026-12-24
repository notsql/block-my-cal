import { Link } from "@tanstack/react-router";

import UserMenu from "@/components/user-menu";
import { Wordmark } from "@/components/wordmark";

export const AppHeader = () => (
  <header className="border-border border-b">
    <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-5 sm:px-8">
      <Link to="/events">
        <Wordmark />
      </Link>
      {/* Pulled out by its padding, so the name lines up with the page's edge. */}
      <div className="-mr-3">
        <UserMenu />
      </div>
    </div>
  </header>
);
