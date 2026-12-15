import { strings } from "../../strings";

type Props = {
  finished: number;
  total: number;
  // An empty routine has nothing to count.
  hideCounter?: boolean;
  dayStreak: number;
  endedStreak: number;
  // Wired in the offline task.
  offline: boolean;
};

export function DayFooter({
  finished,
  total,
  hideCounter,
  dayStreak,
  endedStreak,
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
    </footer>
  );
}
