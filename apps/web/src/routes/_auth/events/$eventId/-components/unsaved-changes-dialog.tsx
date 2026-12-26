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

export const UnsavedChangesDialog = ({
  description,
  finalFocus,
  onLeave,
  onStay,
  open,
}: {
  description: string;
  // What has focus once it closes, if not what had it before.
  finalFocus?: () => HTMLElement | null;
  onLeave: () => void;
  onStay: () => void;
  open: boolean;
}) => {
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      onStay();
    }
  };

  return (
    <AlertDialog onOpenChange={handleOpenChange} open={open}>
      <AlertDialogContent finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction onClick={onLeave} variant="destructive">
            Leave without saving
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
