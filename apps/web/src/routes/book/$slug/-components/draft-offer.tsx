import { Button } from "@bmc/ui/components/button";

export const DRAFT_OFFER_ID = "draft-offer";

// An address with a saved draft was verified: the guest says whether to go on with it, before
// anything new can be saved over it.
export const DraftOffer = ({
  onContinue,
  onStartNew,
}: {
  onContinue: () => void;
  onStartNew: () => void;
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
        Your email is verified. A new one replaces the draft once you start
        filling it in.
      </p>
    </div>
    <div className="flex flex-wrap gap-3">
      <Button onClick={onContinue} type="button">
        Continue where I left off
      </Button>
      <Button onClick={onStartNew} type="button" variant="outline">
        Start a new one
      </Button>
    </div>
  </section>
);
