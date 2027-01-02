import { EmailText } from "@/components/email-text";

// A host's name in a seat's list at a limited width, or their email until they give one.
export const HostName = ({
  host,
}: {
  host: { email: string; name: string | null };
}) => {
  if (host.name === null) {
    return <EmailText email={host.email} />;
  }

  return (
    <span className="block max-w-56 truncate" title={host.name}>
      {host.name}
    </span>
  );
};
