import { CancelBookingButton } from "./cancel-booking-button";

// The way out, at the foot of a booking that has no meeting yet.
export const CancelRow = ({ token }: { token: string }) => (
  <div className="border-t pt-4 first:border-t-0 first:pt-0">
    {/* Its words line up with the rest: the button has no edge of its own. */}
    <div className="-ml-2.5">
      <CancelBookingButton hasMeeting={false} token={token} />
    </div>
  </div>
);
