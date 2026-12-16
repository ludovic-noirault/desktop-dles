import { strings } from "../../strings";

type Props = {
  finished: number;
  total: number;
  // An empty routine has nothing to count.
  hideCounter?: boolean;
  // A broken day: the closed page says the streak ends, so the footer stays silent about it.
  hideStreak?: boolean;
  dayStreak: number;
  endedStreak: number;
  offline: boolean;
};

export function DayFooter({
  finished,
  total,
  hideCounter,
  hideStreak,
  dayStreak,
  endedStreak,
  offline,
}: Props) {
  const counter = strings.aside.counter(finished, total);
  const streak = strings.aside.dayStreak(dayStreak);
  return (
    <footer className="day-foot">
      <p className="foot-line">
        {!hideCounter && (
          <span>
            <b>{counter.finished}</b> {counter.rest}
          </span>
        )}
        {!hideStreak && (
          <span>
            {streak.label} <b>{streak.count}</b> {streak.unit}
          </span>
        )}
      </p>
      {endedStreak >= 2 && (
        <p className="foot-ended">{strings.aside.newStreak(endedStreak)}</p>
      )}
      {offline && (
        <p className="foot-offline" role="status">
          {strings.aside.offline}
        </p>
      )}
    </footer>
  );
}
