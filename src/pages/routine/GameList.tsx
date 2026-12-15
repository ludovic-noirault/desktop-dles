import type { CSSProperties } from "react";
import type { DayStatus, Game } from "../../routine/types";
import { strings } from "../../strings";

type Props = {
  order: Game[];
  statuses: ReadonlyMap<number, DayStatus>;
  current: number;
  // A trial of the pick shows in the panel: no row is current.
  trying: boolean;
  streaks: ReadonlyMap<number, number>;
  // Id of the game whose synopsis bubble is shown and has text, if any.
  describedId: number | null;
  bubbleId: string;
  onSelect(index: number): void;
  onShowBubble(id: number, el: HTMLElement): void;
  onHideBubble(): void;
};

export function GameList({
  order,
  statuses,
  current,
  trying,
  streaks,
  describedId,
  bubbleId,
  onSelect,
  onShowBubble,
  onHideBubble,
}: Props) {
  return (
    // The bubble lives in `.page`, not in this scroller: it cannot follow a
    // scrolling row, so scrolling dismisses it.
    <div className="game-scroll" onScroll={onHideBubble}>
      <div className="game-list" style={{ "--i": current } as CSSProperties}>
        <div className="plate" aria-hidden="true" hidden={trying} />
        <ol>
          {order.map((g, i) => {
            const status: DayStatus | "todo" = statuses.get(g.id) ?? "todo";
            const streak = streaks.get(g.id) ?? 0;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className={status}
                  aria-current={!trying && i === current ? "true" : undefined}
                  aria-describedby={describedId === g.id ? bubbleId : undefined}
                  onMouseEnter={(e) => onShowBubble(g.id, e.currentTarget)}
                  onFocus={(e) => onShowBubble(g.id, e.currentTarget)}
                  onMouseLeave={onHideBubble}
                  onBlur={onHideBubble}
                  onClick={() => onSelect(i)}
                >
                  <span className="num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <svg
                    className="tick"
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    aria-hidden="true"
                  >
                    <path d="M2.5 8.5 6.5 12.5 13.5 3.5" pathLength="1" />
                  </svg>
                  <span className="sr-only">
                    {strings.aside.status[status]}:{" "}
                  </span>
                  <span className="name">
                    <span className="label">{g.name}</span>
                  </span>
                  {streak > 0 && (
                    <span className="streak" aria-hidden="true">
                      {strings.aside.gameStreakShort(streak)}
                    </span>
                  )}
                  <span className="sr-only">
                    {strings.aside.gameStreak(streak)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
