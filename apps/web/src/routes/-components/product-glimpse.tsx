import { DraftsWindow } from "./drafts-window";
import { PhoneBooking } from "./phone-booking";

// A still picture of the product: the organiser's drafts with a guest's phone in front.
export const ProductGlimpse = () => (
  <figure
    aria-label="Sample of the organiser's drafts and a guest's booking page"
    className="flex flex-col gap-3"
  >
    <div
      aria-hidden="true"
      className="pointer-events-none relative pr-16 pb-24 select-none sm:pr-40 sm:pb-10"
      inert
    >
      <DraftsWindow />
      <div className="absolute right-0 bottom-0 w-40 sm:w-56">
        <PhoneBooking />
      </div>
    </div>
    <figcaption className="text-muted-foreground text-xs">
      Sample event. Names are made up.
    </figcaption>
  </figure>
);
