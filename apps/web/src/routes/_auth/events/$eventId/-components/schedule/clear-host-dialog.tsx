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

// Only a sent meeting asks first: its guest and hosts already know the panel.
export const ClearHostDialog = ({
  name,
  onConfirm,
  onOpenChange,
  open,
}: {
  name: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <AlertDialog onOpenChange={onOpenChange} open={open}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Clear the interviewer?</AlertDialogTitle>
        <AlertDialogDescription>
          {name} comes off the panel and the seat is left empty until you fill
          it. This meeting has been sent, so we email them and the guest.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep {name}</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm} variant="destructive">
          Clear interviewer
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
