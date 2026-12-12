export const PrivacyNote = ({ eventName }: { eventName: string }) => (
  <p className="text-muted-foreground max-w-prose text-sm text-pretty">
    The organisers and hosts of {eventName} see your name, email and the times
    you pick, and use them only to arrange your meeting. Everything you enter
    here is deleted when the organiser deletes the event.
  </p>
);
