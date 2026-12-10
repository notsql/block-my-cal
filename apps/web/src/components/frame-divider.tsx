import { FrameCross } from "./frame-cross";

// A hairline that runs the full width of the viewport, crossed where it meets the frame rails.
export const FrameDivider = () => (
  <div aria-hidden="true" className="relative h-px">
    <div className="bg-border absolute top-0 left-1/2 h-px w-screen -translate-x-1/2" />
    <FrameCross className="left-0" />
    <FrameCross className="left-full" />
  </div>
);
