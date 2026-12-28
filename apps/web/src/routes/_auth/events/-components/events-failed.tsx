import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@bmc/ui/components/alert";
import { Button } from "@bmc/ui/components/button";

export const EventsFailed = ({ onRetry }: { onRetry: () => void }) => (
  <div className="px-5 pb-6 sm:px-8">
    <Alert>
      <AlertTitle>Your events didn't load</AlertTitle>
      <AlertDescription>
        Check your connection, then try again.
      </AlertDescription>
      <AlertAction>
        <Button onClick={onRetry} size="sm" variant="outline">
          Try again
        </Button>
      </AlertAction>
    </Alert>
  </div>
);
