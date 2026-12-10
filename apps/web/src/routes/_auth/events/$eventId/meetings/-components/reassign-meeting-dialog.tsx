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
import { Spinner } from "@bmc/ui/components/spinner";

// Only a sent meeting asks first: its guests and hosts already know the panel.
export const ReassignMeetingDialog = ({
  onConfirm,
  onOpenChange,
  open,
  pending,
}: {
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  pending: boolean;
}) => (
  <AlertDialog onOpenChange={onOpenChange} open={open}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Find a new panel?</AlertDialogTitle>
        <AlertDialogDescription>
          We choose the hosts and room again for the same time. If they change,
          we email the guests and hosts.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep panel</AlertDialogCancel>
        <AlertDialogAction disabled={pending} onClick={onConfirm}>
          {pending ? <Spinner /> : null}
          Find a new panel
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
