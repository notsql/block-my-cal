import { createFileRoute, redirect } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";

import type { OneDriveSignIn } from "@/lib/onedrive-sign-in";
import {
  finishOneDriveSignIn,
  setOneDrivePicker,
} from "@/lib/onedrive-sign-in";

const COULD_NOT_OPEN =
  "We couldn't open OneDrive. Try choosing a workbook again.";

const finish = async (answer: {
  code?: string;
  state?: string;
}): Promise<OneDriveSignIn> => {
  try {
    return await finishOneDriveSignIn(answer);
  } catch {
    return { eventId: null, pickerUrl: null, token: null };
  }
};

// Where Microsoft sends an organiser back from OneDrive's own sign-in, on their way to the
// event's connectors, where the picker opens. Entra matches return addresses exactly, so the
// event is remembered in the browser rather than named here.
export const Route = createFileRoute("/_auth/connect/onedrive/")({
  ssr: false,
  validateSearch: z.object({
    code: z.string().optional().catch(undefined),
    state: z.string().optional().catch(undefined),
  }),
  beforeLoad: async ({ context: { queryClient }, search }) => {
    const { eventId, pickerUrl, token } = await finish(search);

    if (token === null) {
      toast.error(COULD_NOT_OPEN);
    } else {
      setOneDrivePicker(queryClient, eventId, {
        pickerUrl,
        token,
      });
    }

    if (eventId === null) {
      throw redirect({ to: "/events", replace: true });
    }

    throw redirect({
      to: "/events/$eventId/settings/connectors",
      params: { eventId },
      replace: true,
    });
  },
});
