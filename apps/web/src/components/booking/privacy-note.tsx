import { Link } from "@tanstack/react-router";

export const PrivacyNote = ({
  eventName,
  hasQuestions,
}: {
  eventName: string;
  hasQuestions: boolean;
}) => (
  <p className="text-muted-foreground max-w-prose text-sm text-pretty">
    <span>
      The organisers and hosts of {eventName} see your name, email
      {hasQuestions ? ", answers" : ""} and the times you pick, and use them
      only to arrange your meeting. Everything you enter here is deleted when
      the organiser deletes the event.
    </span>{" "}
    <span>
      See our{" "}
      <Link
        className="text-foreground underline underline-offset-4 hover:decoration-2"
        rel="noopener"
        target="_blank"
        to="/privacy"
      >
        privacy policy
      </Link>
      .
    </span>
  </p>
);
