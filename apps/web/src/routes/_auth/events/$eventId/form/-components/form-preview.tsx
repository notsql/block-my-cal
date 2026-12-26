import type { FormItemView } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";

import { PreviewFields } from "./preview-fields";

// The form as guests see it, to try out. What is typed is gone once it closes.
export const FormPreview = ({ items }: { items: FormItemView[] }) => (
  <Dialog>
    <DialogTrigger render={<Button type="button" variant="outline" />}>
      Preview
    </DialogTrigger>
    <DialogContent className="flex max-h-11/12 flex-col sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Preview</DialogTitle>
        <DialogDescription>
          Guests see each section as its own step.
        </DialogDescription>
      </DialogHeader>
      <div className="-mx-6 min-h-0 overflow-y-auto px-6 pb-1">
        <PreviewFields items={items} />
      </div>
    </DialogContent>
  </Dialog>
);
