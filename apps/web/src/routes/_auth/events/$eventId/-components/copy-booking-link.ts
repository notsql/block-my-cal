import { toast } from "sonner";

export const bookingUrl = (publicSlug: string): string =>
  new URL(`/book/${publicSlug}`, window.location.origin).href;

// Whether it could be copied.
export const copyBookingLink = async (url: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");

    return true;
  } catch {
    toast.error("Couldn't copy the link. Select it and copy it instead.");

    return false;
  }
};
