import { Spinner } from "@bmc/ui/components/spinner";

export const Working = ({ message }: { message: string }) => (
  <div className="text-muted-foreground flex items-center gap-2 text-sm">
    <Spinner />
    <span>{message}</span>
  </div>
);
