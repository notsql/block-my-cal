import { Button } from "@bmc/ui/components/button";

export const ListFailed = ({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) => (
  <div className="flex flex-col items-start gap-3">
    <p className="text-muted-foreground text-sm">{message}</p>
    <Button
      disabled={retrying}
      onClick={onRetry}
      type="button"
      variant="outline"
    >
      Try again
    </Button>
  </div>
);
