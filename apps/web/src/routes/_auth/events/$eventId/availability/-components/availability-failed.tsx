import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { Button } from "@bmc/ui/components/button";

export const AvailabilityFailed = ({ onRetry }: { onRetry: () => void }) => (
  <div className="max-sm:bg-card flex flex-1 flex-col items-start gap-3 border-t p-5 max-sm:-mx-5 max-sm:-mb-10 sm:p-6">
    <Alert variant="destructive">
      <AlertDescription>
        We couldn't load this availability. Check your connection and try again.
      </AlertDescription>
    </Alert>
    <Button onClick={onRetry} variant="outline">
      Try again
    </Button>
  </div>
);
