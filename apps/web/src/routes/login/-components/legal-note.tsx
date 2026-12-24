import { Link } from "@tanstack/react-router";

const legalLink =
  "text-foreground underline underline-offset-4 hover:decoration-2";

export const LegalNote = () => (
  <p className="text-muted-foreground text-sm text-pretty">
    By continuing you agree to the{" "}
    <Link className={legalLink} to="/terms">
      Terms of service
    </Link>{" "}
    and{" "}
    <Link className={legalLink} to="/privacy">
      Privacy policy
    </Link>
    .
  </p>
);
