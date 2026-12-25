// The whole name is hidden text, as browsers would put a space before a separate ", not set".
export const AvailabilityUnsetLabel = ({ label }: { label: string }) => (
  <>
    <span aria-hidden="true">{label}</span>
    <span
      aria-hidden="true"
      className="bg-warning size-2 shrink-0 rounded-full"
    />
    <span className="sr-only">{label}, not set</span>
  </>
);
