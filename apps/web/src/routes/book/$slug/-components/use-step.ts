import { useState } from "react";

import { STEP_HEADING, StepId } from "./form-steps";

interface Place {
  id: string;
  // The steps there were when the guest got here.
  ids: string[];
}

// The same step while it is there, or else the one now in its place.
const placeAmong = (ids: string[], place: Place): string => {
  if (ids.includes(place.id)) {
    return place.id;
  }

  const later = place.ids.slice(place.ids.indexOf(place.id) + 1);

  return later.find((id) => ids.includes(id)) ?? StepId.Times;
};

const moveBy =
  (offset: number) =>
  ({ id, ids }: Place): Place => ({
    id: ids[ids.indexOf(id) + offset] ?? id,
    ids,
  });

// Which step the guest is on. It is kept by ID, as the organiser can add and remove sections
// while the guest is filling the form in.
export const useStep = (
  ids: string[],
  requestFocus: (selector: string) => void,
  // Before the guest moves to another step.
  onLeave: () => void
) => {
  const [place, setPlace] = useState<Place>({ id: StepId.Details, ids });
  const stepId = placeAmong(ids, place);

  if (ids.join() !== place.ids.join()) {
    setPlace({ id: stepId, ids });

    if (stepId !== place.id) {
      requestFocus(STEP_HEADING);
    }
  }

  const move = (offset: number) => {
    onLeave();
    setPlace(moveBy(offset));
    requestFocus(STEP_HEADING);
  };

  return {
    goBack: () => move(-1),
    goNext: () => move(1),
    goTo: (id: string, focus = STEP_HEADING) => {
      onLeave();
      setPlace((current) => ({ ...current, id }));
      requestFocus(focus);
    },
    stepId,
  };
};
