import type { CSSProperties, KeyboardEvent } from "react";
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
  // Up and Down walk the row buttons, clamped at the ends. Enter is the
  // button's own click.
  const walk = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    const rows = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>("li > button"),
    );
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (at === -1) return;
    e.preventDefault();
    const next = e.key === "ArrowUp" ? at - 1 : at + 1;
    rows[Math.min(rows.length - 1, Math.max(0, next))].focus();
  };

  return (
    // The bubble lives in `.page`, not in this scroller: it cannot follow a
    // scrolling row, so scrolling dismisses it.
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys come from the row buttons and bubble here
    <div className="game-scroll" onScroll={onHideBubble} onKeyDown={walk}>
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
