import type { DayStates } from "./day-state";
import { stateOn } from "./day-state";
import { DAYS_ON_SCREEN } from "./grid-columns";
import { useWeekSlide } from "./use-week-slide";
import { WeekCopy } from "./week-copy";
import { WEEK_PAGE_CLASS } from "./week-row-classes";
import { WeekRowDay } from "./week-row-day";

// Every day of the week, with a pill over the ones on screen. A tap scrolls to that day,
// and the row slides sideways to the weeks either side.
export const WeekRow = ({
  days,
  dayStates,
  firstShown,
  nextDays,
  onNextDays,
  onPreviousDays,
  onShow,
  previousDays,
}: {
  days: string[];
  // Marks each day with a dot, where there is something to say.
  dayStates?: DayStates;
  // The day at the grid's left edge; outside these days when it is a neighbour's.
  firstShown: number;
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  onShow: (index: number) => void;
  previousDays?: string[];
}) => {
  const { handlers, row } = useWeekSlide({
    firstDay: days[0],
    hasPrevious: previousDays !== undefined,
    onNext: onNextDays,
    onPrevious: onPreviousDays,
  });
  const pillStart = Math.max(firstShown, 0);
  const pillEnd = Math.min(firstShown + DAYS_ON_SCREEN, days.length) - 1;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset groups form fields, and these are not.
    <div
      aria-label="Days"
      className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain border-b select-none"
      ref={row}
      role="group"
      {...handlers}
    >
      {previousDays ? (
        <WeekCopy dayStates={dayStates} days={previousDays} />
      ) : null}
      <div className={WEEK_PAGE_CLASS}>
        {days.map((day, index) => (
          <WeekRowDay
            day={day}
            index={index}
            // biome-ignore lint/suspicious/noArrayIndexKey: keyed by column, so other days update it in place; taking it out makes a phone jump to the top.
            key={index}
            onShow={onShow}
            pillEnd={index === pillEnd}
            pillStart={index === pillStart}
            shown={index >= pillStart && index <= pillEnd}
            state={dayStates && stateOn(dayStates, day)}
          />
        ))}
      </div>
      {nextDays ? <WeekCopy dayStates={dayStates} days={nextDays} /> : null}
    </div>
  );
};
