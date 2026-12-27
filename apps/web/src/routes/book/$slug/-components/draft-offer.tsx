import { Button } from "@bmc/ui/components/button";

export const DRAFT_OFFER_ID = "draft-offer";

// A draft came back to a guest who has already filled some of the form in: they say which counts.
export const DraftOffer = ({
  onKeep,
  onUse,
}: {
  onKeep: () => void;
  onUse: () => void;
}) => (
  <section
    aria-labelledby={DRAFT_OFFER_ID}
    className="flex flex-col gap-4 rounded-xl border p-4"
  >
    <div className="flex flex-col gap-1">
      <h3
        className="font-semibold outline-none"
        id={DRAFT_OFFER_ID}
        tabIndex={-1}
      >
        You have a saved draft
      </h3>
      <p className="text-muted-foreground text-sm text-pretty">
        Your email is verified. The draft would replace what you've typed here.
      </p>
    </div>
    <div className="flex flex-wrap gap-3">
      <Button onClick={onUse} type="button">
        Use saved draft
      </Button>
      <Button onClick={onKeep} type="button" variant="outline">
        Keep what I've typed
      </Button>
    </div>
  </section>
);
