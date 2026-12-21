import { Link } from "@tanstack/react-router";

import { Wordmark } from "@/components/wordmark";

const footerLink =
  "hover:text-foreground underline-offset-4 transition-colors hover:underline";

export const SiteFooter = () => (
  <footer className="text-muted-foreground flex flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
    <Wordmark className="text-foreground" />
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
      <p>Interview scheduling for recruitment rounds.</p>
      <nav aria-label="Legal" className="flex gap-5">
        <Link className={footerLink} to="/privacy">
          Privacy
        </Link>
        <Link className={footerLink} to="/terms">
          Terms
        </Link>
      </nav>
    </div>
  </footer>
);
