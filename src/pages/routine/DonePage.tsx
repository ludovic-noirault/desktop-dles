import { type CSSProperties, useEffect, useRef, useState } from "react";
import { dayParts, nextDay } from "../../routine/day";
import { strings } from "../../strings";
import { DayHead } from "./DayHead";

type Props = {
  outcome: "done" | "closed";
  day: string;
  // Streak through today when done, through yesterday when closed.
  dayStreak: number;
  finished: number;
  ignored: number;
  // True when the page appears through the tear: the numeral then flips.
  flip: boolean;
  // The list this page replaces held the focus: the title takes it.
  takeFocus: boolean;
  onSeeToday(): void;
};

/** Tomorrow's page, shown under the page that tore off. The pick card and the footer follow it. */
export function DonePage({
  outcome,
  day,
  dayStreak,
  finished,
  ignored,
  flip,
  takeFocus,
  onSeeToday,
}: Props) {
  const [flips] = useState(flip);
  const [takes] = useState(takeFocus);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takes) title.current?.focus();
  }, [takes]);
  const tomorrow = nextDay(day);
  const { weekday, number, month } = dayParts(tomorrow);
  return (
    <>
      <DayHead day={tomorrow} />
      <p className="sr-only">{strings.done.tomorrow(weekday, number, month)}</p>
      <div className="done-body">
        {outcome === "done" ? (
          <>
            <h2 className="done-title" ref={title} tabIndex={-1}>
              {strings.done.title}
            </h2>
            <p className="done-streak">
              {/* Yesterday's value: the streak before today counted. */}
              <Flip value={dayStreak} from={dayStreak - 1} animate={flips} />
              <span className="done-unit">
                {strings.done.daysInARow(dayStreak)}
              </span>
            </p>
            <p className="done-line">{strings.done.tally(finished, ignored)}</p>
          </>
        ) : (
          <>
            <h2 className="done-title" ref={title} tabIndex={-1}>
              {strings.closed.title}
            </h2>
            <p className="done-line">{strings.closed.nothing}</p>
            {dayStreak >= 1 && (
              <p className="done-line">
                {strings.closed.streakEnds(dayStreak)}
              </p>
            )}
          </>
        )}
        <button type="button" className="see-today" onClick={onSeeToday}>
          {strings.done.seeToday}
        </button>
      </div>
    </>
  );
}

/** A flip-calendar numeral: the old top folds down, the new bottom folds into place. */
function Flip({
  value,
  from,
  animate,
}: {
  value: number;
  from: number;
  animate: boolean;
}) {
  const turning = animate && from !== value;
  return (
    <span
      className={turning ? "flip turning" : "flip"}
      role="img"
      aria-label={String(value)}
      style={{ "--digits": String(String(value).length) } as CSSProperties}
    >
      <span className="flip-size" aria-hidden="true">
        {value}
      </span>
      <span className="flip-layer top" aria-hidden="true">
        {value}
      </span>
      <span className="flip-layer bottom" aria-hidden="true">
        {turning ? from : value}
      </span>
      {turning && (
        <>
          <span className="flip-layer top flap-out" aria-hidden="true">
            {from}
          </span>
          <span className="flip-layer bottom flap-in" aria-hidden="true">
            {value}
          </span>
        </>
      )}
    </span>
  );
}
