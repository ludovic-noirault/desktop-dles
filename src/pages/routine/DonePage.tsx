import { type CSSProperties, useState } from "react";
import { nextDay } from "../../routine/day";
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
  onSeeToday,
}: Props) {
  const [flips] = useState(flip);
  return (
    <>
      <DayHead day={nextDay(day)} />
      <div className="done-body">
        {outcome === "done" ? (
          <>
            <h2 className="done-title">{strings.done.title}</h2>
            <p className="done-streak">
              <Flip value={dayStreak} from={dayStreak - 1} animate={flips} />
              <span className="done-unit">
                {strings.done.daysInARow(dayStreak)}
              </span>
            </p>
            <p className="done-line">{strings.done.tally(finished, ignored)}</p>
          </>
        ) : (
          <>
            <h2 className="done-title">{strings.closed.title}</h2>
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
