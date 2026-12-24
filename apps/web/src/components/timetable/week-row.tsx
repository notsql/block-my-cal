import { DAYS_ON_SCREEN } from "./grid-columns";
import { useWeekSlide } from "./use-week-slide";
import { WeekCopy } from "./week-copy";
import { WEEK_PAGE_CLASS } from "./week-row-classes";
import { WeekRowDay } from "./week-row-day";

// Every day of the week, with a pill over the ones on screen. A tap scrolls to that day,
// and the row slides sideways to the weeks either side.
export const WeekRow = ({
  days,
  firstShown,
  nextDays,
  onNextDays,
  onPreviousDays,
  onShow,
  previousDays,
}: {
  days: string[];
  firstShown: number;
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  onShow: (index: number) => void;
  previousDays?: string[];
}) => {
  const { handlers, row } = useWeekSlide({
    hasPrevious: previousDays !== undefined,
    onNext: onNextDays,
    onPrevious: onPreviousDays,
  });
  const lastShown = Math.min(firstShown + DAYS_ON_SCREEN, days.length) - 1;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset groups form fields, and these are not.
    <div
      aria-label="Days"
      className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain border-b select-none"
      ref={row}
      role="group"
      {...handlers}
    >
      {previousDays ? <WeekCopy days={previousDays} /> : null}
      <div className={WEEK_PAGE_CLASS}>
        {days.map((day, index) => (
          <WeekRowDay
            day={day}
            index={index}
            key={day}
            onShow={onShow}
            pillEnd={index === lastShown}
            pillStart={index === firstShown}
            shown={index >= firstShown && index <= lastShown}
          />
        ))}
      </div>
      {nextDays ? <WeekCopy days={nextDays} /> : null}
    </div>
  );
};
