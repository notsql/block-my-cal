import { Button } from "@bmc/ui/components/button";

export const ReadFailed = ({
  onChooseAnother,
  onRetry,
}: {
  onChooseAnother: () => void;
  onRetry: () => void;
}) => (
  <div className="flex flex-col items-start gap-3">
    <p className="text-muted-foreground text-sm">We couldn't read that form.</p>
    <div className="flex flex-wrap gap-2">
      <Button onClick={onRetry} type="button" variant="outline">
        Try again
      </Button>
      <Button onClick={onChooseAnother} type="button" variant="outline">
        Choose another form
      </Button>
    </div>
  </div>
);
