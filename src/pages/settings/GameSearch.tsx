import { Search } from "lucide-react";
import {
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRoutine } from "../../app/RoutineProvider";
import {
  type SearchSource,
  type Suggestion,
  searchGames,
} from "../../dles/search";
import { dailyPick } from "../../dles/useDailyPick";
import type { Game } from "../../routine/types";
import { strings } from "../../strings";
import { nextActive } from "./activeOption";

type Props = {
  games: Game[];
  busy: boolean;
  onAdd: (name: string, url: string) => Promise<boolean>;
  onAddByUrl: (name: string) => void;
};

const text = strings.settings.search;

export function GameSearch({ games, busy, onAdd, onAddByUrl }: Props) {
  const { state } = useRoutine();
  const day = state.day;
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(-1);
  const [source, setSource] = useState<SearchSource | null>(null);
  // Blocks a second choice in the same tick, before `pending` re-renders.
  const adding = useRef(false);

  useEffect(() => {
    let cancelled = false;
    dailyPick()
      .then((api) => api.searchSource(day))
      .then((loaded) => {
        if (cancelled) return;
        setSource(loaded);
        // The old indexes point into a list that no longer exists.
        setActive(-1);
      });
    return () => {
      cancelled = true;
    };
  }, [day]);

  const blank = query.trim() === "";
  const suggestions = useMemo(
    () => (source ? searchGames(query, source.games, games) : []),
    [query, source, games],
  );
  const showList = !blank && open;
  const hasOptions = showList && source !== null && suggestions.length > 0;
  const optionId = (s: Suggestion) => `${id}-${s.key}`;

  const choose = async (s: Suggestion) => {
    if (s.inRoutine || busy || adding.current) return;
    adding.current = true;
    try {
      if (await onAdd(s.name, s.url)) {
        setQuery("");
        setActive(-1);
      }
    } finally {
      adding.current = false;
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!hasOptions) {
        setOpen(true);
        return;
      }
      setActive(
        nextActive(
          suggestions.map((s) => s.inRoutine),
          active,
          e.key === "ArrowDown" ? 1 : -1,
        ),
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = hasOptions ? suggestions[active] : undefined;
      if (picked) choose(picked);
    } else if (e.key === "Escape") {
      if (showList) setOpen(false);
      else setQuery("");
      setActive(-1);
    }
  };

  return (
    <div className="game-search">
      <h3 className="search-heading">{text.heading}</h3>
      {/* The frame carries the focus ring: the input inside it draws none. */}
      <div className="search-box">
        <Search aria-hidden="true" size={16} strokeWidth={2.25} />
        <input
          type="text"
          className="search-field"
          role="combobox"
          aria-expanded={hasOptions}
          aria-controls={hasOptions ? listId : undefined}
          aria-activedescendant={
            hasOptions && suggestions[active]
              ? optionId(suggestions[active])
              : undefined
          }
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={text.label}
          aria-label={text.label}
        />
      </div>
      {hasOptions && (
        // Options are never focused: the input keeps the focus and points at
        // the active one with aria-activedescendant, so keys are handled there.
        <div id={listId} role="listbox" aria-label={text.label}>
          {suggestions.map((s, i) => (
            // biome-ignore lint/a11y/useFocusableInteractive: combobox pattern, see above
            // biome-ignore lint/a11y/useKeyWithClickEvents: the input handles the keyboard
            <div
              key={s.key}
              id={optionId(s)}
              role="option"
              aria-selected={i === active}
              aria-disabled={s.inRoutine || undefined}
              className={[
                "option",
                i === active && "active",
                s.inRoutine && "muted",
              ]
                .filter(Boolean)
                .join(" ")}
              // The input keeps the focus, so the click never blurs it.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              <span className="option-name">{s.name}</span>
              {/* Dot leaders, as in a printed index. */}
              <span className="option-dots" aria-hidden="true" />
              <span className="option-meta">
                {s.inRoutine
                  ? strings.share.alreadyPresent
                  : (s.category ?? "")}
              </span>
            </div>
          ))}
        </div>
      )}
      {/* Always mounted: a live region must exist before its text changes to be announced. */}
      <div role="status" className="search-status">
        {showList && source === null && <div>{text.loading}</div>}
        {showList && source !== null && suggestions.length === 0 && (
          <div>
            {text.noMatch(query.trim())}{" "}
            <button
              type="button"
              className="ink-action"
              onClick={() => onAddByUrl(query.trim())}
            >
              {text.noMatchAction}
            </button>
          </div>
        )}
        {!blank && source?.limited && <div>{text.limited}</div>}
      </div>
    </div>
  );
}
