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
export const SwapHostDialog = ({
  from,
  onConfirm,
  onOpenChange,
  open,
  to,
}: {
  from: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  to: string;
}) => (
  <AlertDialog onOpenChange={onOpenChange} open={open}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Change the interviewer?</AlertDialogTitle>
        <AlertDialogDescription>
          {to} takes {from}'s place. This meeting has been sent, so we email
          them both and the guest.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep {from}</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm}>
          Change interviewer
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
