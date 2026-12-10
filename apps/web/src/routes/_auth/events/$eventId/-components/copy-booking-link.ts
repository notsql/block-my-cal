import { toast } from "sonner";

export const bookingUrl = (publicSlug: string): string =>
  new URL(`/book/${publicSlug}`, window.location.origin).href;

export const copyBookingLink = async (url: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch {
    toast.error("Couldn't copy the link. Select it and copy it instead.");
  }
};
