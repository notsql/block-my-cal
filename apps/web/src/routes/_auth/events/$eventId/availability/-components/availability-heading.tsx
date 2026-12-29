// A phone's calendar needs the room, and the tab already names the page.
export const AvailabilityHeading = ({ id }: { id?: string }) => (
  <div className="flex flex-col gap-1 px-6 pt-6 pb-5 max-sm:sr-only">
    <h2 className="text-2xl font-semibold tracking-tight" id={id}>
      Availability
    </h2>
    <p className="text-muted-foreground">
      Drag across the grid to mark when you're free; drag from a filled cell to
      clear it.
    </p>
  </div>
);
