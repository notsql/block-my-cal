import { Alert, AlertDescription } from "@bmc/ui/components/alert";

// What went wrong with the whole form, rather than with one field.
export const FormAlert = ({ message }: { message: string | null }) => {
  if (message === null) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
};
