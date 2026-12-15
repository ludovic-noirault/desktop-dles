import { strings } from "../../strings";

type Props = {
  finished: number;
  total: number;
  // An empty routine has nothing to count.
  hideCounter?: boolean;
  dayStreak: number;
  endedStreak: number;
  offline: boolean;
};

export function DayFooter({
  finished,
  total,
  hideCounter,
  dayStreak,
  endedStreak,
  offline,
}: Props) {
  return (
    <footer className="day-foot">
      <p className="foot-line">
        {!hideCounter && <span>{strings.aside.counter(finished, total)}</span>}
        <span>{strings.aside.dayStreak(dayStreak)}</span>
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
