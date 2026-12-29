import { LinkButton } from "@/components/booking/link-button";

// Beside an email that is only text, the way back to editing it.
export const ChangeEmailButton = ({ onClick }: { onClick: () => void }) => (
  <LinkButton accessibleName="Change email" label="Change" onClick={onClick} />
);
