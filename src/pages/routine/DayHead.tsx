import { dayParts } from "../../routine/day";

/** The top of the calendar page: weekday in red caps, the day number, the month. */
export function DayHead({ day }: { day: string }) {
  const { weekday, number, month } = dayParts(day);
  return (
    <div className="day-head" aria-hidden="true">
      <div className="day-weekday">{weekday}</div>
      <div className="day-number">{number}</div>
      <div className="day-month">{month}</div>
    </div>
  );
}
