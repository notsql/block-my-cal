import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@bmc/ui/components/alert-dialog";

export const OpenAnywayDialog = ({
  gaps,
  onOpenAnyway,
  onOpenChange,
  open,
}: {
  gaps: string[];
  onOpenAnyway: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <AlertDialog onOpenChange={onOpenChange} open={open}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Open before you finish setting up?</AlertDialogTitle>
        <AlertDialogDescription>
          Guests can open the booking link straight away.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {gaps.map((gap) => (
          <li key={gap}>{gap}</li>
        ))}
      </ul>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep setting up</AlertDialogCancel>
        <AlertDialogAction onClick={onOpenAnyway} variant="outline">
          Open anyway
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
