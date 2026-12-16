import { ArrowRight, Plus, Shuffle } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
  useState,
} from "react";
import { isAdded, type StarterGame } from "../../dles/starter";
import type { PadState } from "../../dles/starterPad";
import { useRefocus } from "../../dles/useRefocus";
import type { TornPage } from "../../dles/useStarter";
import type { Game } from "../../routine/types";
import { strings } from "../../strings";

// Safety net above `tear-off` (560 ms): a missed `animationend`, or the sheet
// hidden under reduced motion, must not leave the torn page in the state.
const TEAR_TIMEOUT_MS = 1200;
const MAX_CATEGORIES = 3;

type Props = {
  ref?: Ref<HTMLElement>;
  state: PadState;
  routine: Game[];
  busy: boolean;
  /** Per page: whether "Another one" has a game left to draw. */
  swappable: readonly boolean[];
  torn: TornPage | null;
  onAdd(index: number): void;
  onUndo(index: number): void;
  onNext(): void;
  onGoto(index: number): void;
  onAnother(index: number): void;
  onTry(index: number): void;
  onStart(): void;
  onSkip(): void;
  onTorn(): void;
};

/** Family, position, name, categories, description and loved count of one page. */
function PageFace({
  page,
  index,
  total,
  turn,
}: {
  page: StarterGame;
  index: number;
  total: number;
  turn: boolean;
}) {
  const categories = page.categories.slice(0, MAX_CATEGORIES);
  const loved = page.loved;
  // The numeral is set apart from the words around it (DESIGN.md: numerals in condensed).
  const [lovedBefore, lovedAfter] =
    loved === null ? ["", ""] : strings.starter.loved(loved).split(`${loved}`);
  return (
    <div className={turn ? "pad-face turn" : "pad-face"}>
      <p className="pad-family">
        {page.family === "known"
          ? strings.starter.known
          : strings.starter.unusual}
        {" · "}
        {strings.starter.position(index + 1, total)}
      </p>
      <h3
        className="pad-name"
        style={{ "--len": Math.max(page.name.length, 4) } as CSSProperties}
      >
        {page.name}
      </h3>
      {categories.length > 0 && (
        <p className="pad-categories">{categories.join(" · ")}</p>
      )}
      <div className="pad-perf" aria-hidden="true" />
      {page.description && (
        <p className="pad-description">{page.description}</p>
      )}
      {loved !== null && (
        <p className="pad-loved">
          {lovedBefore}
          <b>{loved}</b>
          {lovedAfter}
        </p>
      )}
    </div>
  );
}

/**
 * The starter pad in the game panel: five pages of games to add, one at a
 * time, with stubs to come back to any page and a last page to start.
 */
export function StarterPad({
  ref,
  state,
  routine,
  busy,
  swappable,
  torn,
  onAdd,
  onUndo,
  onNext,
  onGoto,
  onAnother,
  onTry,
  onStart,
  onSkip,
  onTorn,
}: Props) {
  const ready = state.status === "ready" ? state : null;
  const pages = ready?.pages ?? [];
  const current = ready?.current ?? 0;
  const page = pages[current];
  const count = routine.length;
  const addFocus = useRefocus(busy);
  const undoFocus = useRefocus(busy);
  const actionsRef = useRef<HTMLDivElement>(null);
  // Whether the focus sits in the pad: a removed button fires no blur, so the
  // last answer stands until the focus really leaves.
  const padFocus = useRef(false);
  // "Another one" turns the page it was pressed on, and only that one.
  const [turnAt, setTurnAt] = useState<number | null>(null);
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setTurnAt(null);
  }

  useEffect(() => {
    if (!torn) return;
    const timer = setTimeout(onTorn, TEAR_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [torn, onTorn]);

  // A page change can remove the focused button (Add on the fifth page, Undo,
  // Next on the last game). The focus then goes to the page's main action
  // instead of the body. Declared after the refocus hooks, which run first.
  useEffect(() => {
    if (!padFocus.current || busy) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const actions = actionsRef.current;
    (
      actions?.querySelector<HTMLElement>("[data-primary]:not(:disabled)") ??
      actions?.querySelector<HTMLElement>("button:not(:disabled)")
    )?.focus();
  });

  const tornSheet = torn ? (
    <div
      key={torn.index}
      className="pad-sheet pad-tear"
      aria-hidden="true"
      inert
      onAnimationEnd={(e) => {
        if (e.animationName === "tear-off") onTorn();
      }}
    >
      <PageFace
        page={torn.page}
        index={torn.index}
        total={pages.length}
        turn={false}
      />
    </div>
  ) : null;

  let sheet: ReactNode;
  if (!ready) {
    sheet = (
      <div className="pad-sheet pad-loading">
        <p role="status">{strings.starter.loading}</p>
      </div>
    );
  } else if (!page) {
    // The last page, after the games.
    sheet = (
      <div className="pad-sheet pad-last">
        <div className="pad-face">
          <p className="pad-name pad-total">{count}</p>
          <p className="pad-categories">{strings.starter.count}</p>
        </div>
        <div className="pad-actions" ref={actionsRef}>
          {count > 0 ? (
            <button
              type="button"
              className="pad-btn pad-start"
              data-primary
              onClick={onStart}
            >
              {strings.starter.start(count)}
            </button>
          ) : (
            <button
              type="button"
              className="pad-btn"
              data-primary
              onClick={onSkip}
            >
              {strings.starter.skip}
            </button>
          )}
        </div>
      </div>
    );
  } else {
    const added = isAdded(page, routine);
    sheet = (
      <div className="pad-sheet">
        <PageFace
          key={page.url}
          page={page}
          index={current}
          total={pages.length}
          turn={turnAt === current}
        />
        <div className="pad-actions" ref={actionsRef}>
          <button
            key="try"
            className="pad-btn"
            type="button"
            data-pad-try
            onClick={() => onTry(current)}
          >
            {strings.starter.try}
          </button>
          {added ? (
            <>
              <span key="added" className="pad-added">
                {strings.starter.added}
              </span>
              <button
                key="undo"
                className="pad-btn"
                type="button"
                ref={undoFocus.ref}
                disabled={busy}
                onClick={(e) => {
                  undoFocus.mark(e);
                  onUndo(current);
                }}
              >
                {strings.starter.undo}
              </button>
            </>
          ) : (
            <button
              key="add"
              className="pad-btn"
              type="button"
              ref={addFocus.ref}
              data-primary
              disabled={busy}
              onClick={(e) => {
                addFocus.mark(e);
                onAdd(current);
              }}
            >
              <Plus aria-hidden="true" size={16} />
              {strings.starter.add}
            </button>
          )}
          <button
            key="another"
            className="pad-btn"
            type="button"
            disabled={added || !swappable[current]}
            onClick={() => {
              setTurnAt(current);
              onAnother(current);
            }}
          >
            <Shuffle aria-hidden="true" size={16} />
            {strings.starter.another}
          </button>
          <button key="next" className="pad-btn" type="button" onClick={onNext}>
            {strings.starter.next}
            <ArrowRight aria-hidden="true" size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      ref={ref}
      className="pad"
      aria-labelledby="pad-title"
      onFocusCapture={() => {
        padFocus.current = true;
      }}
      onBlurCapture={(e) => {
        padFocus.current =
          e.relatedTarget instanceof Node &&
          e.currentTarget.contains(e.relatedTarget);
      }}
    >
      <div className="pad-top">
        <h2 id="pad-title">{strings.starter.title}</h2>
        <button type="button" className="pad-btn pad-skip" onClick={onSkip}>
          {strings.starter.skip}
        </button>
      </div>
      <div className="pad-body">
        <div className="pad-stubs">
          {ready
            ? pages.map((p, i) => (
                <button
                  key={p.url}
                  type="button"
                  className={isAdded(p, routine) ? "pad-stub torn" : "pad-stub"}
                  aria-label={strings.starter.page(i + 1, isAdded(p, routine))}
                  aria-current={i === current ? "step" : undefined}
                  onClick={() => onGoto(i)}
                >
                  <span className="pad-mark" />
                </button>
              ))
            : [1, 2, 3, 4, 5].map((n) => (
                <span key={n} className="pad-stub" aria-hidden="true">
                  <span className="pad-mark" />
                </span>
              ))}
        </div>
        <div className="pad-stack">
          <div className="pad-under u2" aria-hidden="true" />
          <div className="pad-under u1" aria-hidden="true" />
          {sheet}
          {tornSheet}
        </div>
        <div className="pad-foot">
          {ready && page && (
            <>
              <span className="pad-count">
                <b>{count}</b> {strings.starter.count}
              </span>
              {count > 0 && (
                <button
                  type="button"
                  className="pad-btn pad-start"
                  onClick={onStart}
                >
                  {strings.starter.start(count)}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
