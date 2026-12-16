import { Plus, Shuffle, Sparkles } from "lucide-react";
import { type Ref, useState } from "react";
import { IconButton } from "../app/IconButton";
import type { StoredPick } from "../storage/pickRepo";
import { strings } from "../strings";
import { useRefocus } from "./useRefocus";

type Props = {
  ref?: Ref<HTMLElement>;
  pick: StoredPick;
  busy: boolean;
  trying: boolean;
  describedBy?: string;
  onTry(): void;
  onAdd(): void;
  onAnother(): void;
  onFocusIn(): void;
  onFocusOut(): void;
};

// dles.gg did not answer: the card says so and offers another try.
export function PickUnavailable({
  onRetry,
  busy,
}: {
  onRetry(): void;
  busy: boolean;
}) {
  const retry = useRefocus(busy);
  return (
    <section className="pick-card unavailable">
      <p className="pick-label">
        <Sparkles aria-hidden="true" size={14} />
        {strings.pick.title}
      </p>
      <p className="pick-error" role="status">
        {strings.pick.unavailable}
      </p>
      <button
        type="button"
        className="pick-retry"
        ref={retry.ref}
        disabled={busy}
        onClick={(e) => {
          retry.mark(e);
          onRetry();
        }}
      >
        {strings.pick.retry}
      </button>
    </section>
  );
}

// The catalog answered but every game is already in the routine or skipped.
export function PickExhausted() {
  return (
    <section className="pick-card unavailable">
      <p className="pick-label">
        <Sparkles aria-hidden="true" size={14} />
        {strings.pick.title}
      </p>
      <p className="pick-none">{strings.pick.exhausted}</p>
    </section>
  );
}

export function PickCard({
  ref,
  pick,
  busy,
  trying,
  describedBy,
  onTry,
  onAdd,
  onAnother,
  onFocusIn,
  onFocusOut,
}: Props) {
  const another = useRefocus(busy);
  // The page turns only after "Another one", not when the card first shows.
  const [turned, setTurned] = useState(false);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover and focus-within only toggle a tooltip, the card has no action of its own
    <section
      ref={ref}
      className={trying ? "pick-card selected" : "pick-card"}
      onMouseEnter={onFocusIn}
      onMouseLeave={onFocusOut}
      onFocus={onFocusIn}
      onBlur={onFocusOut}
    >
      <p className="pick-label">
        <Sparkles aria-hidden="true" size={14} />
        {strings.pick.title}
      </p>
      <div key={pick.slug} className={turned ? "pick-face turn" : "pick-face"}>
        <button
          type="button"
          className="pick-name"
          aria-label={strings.pick.tryLabel(pick.name)}
          aria-pressed={trying}
          onClick={onTry}
        >
          {pick.name}
        </button>
        {pick.category && (
          <span className="pick-category">{pick.category}</span>
        )}
      </div>
      <div className="pick-actions">
        <IconButton
          label={strings.pick.add}
          icon={Plus}
          tip
          className="primary"
          disabled={busy}
          aria-describedby={describedBy}
          onClick={() => onAdd()}
        />
        <IconButton
          label={strings.pick.another}
          icon={Shuffle}
          tip
          ref={another.ref}
          disabled={busy}
          aria-describedby={describedBy}
          onClick={(e) => {
            another.mark(e);
            setTurned(true);
            onAnother();
          }}
        />
      </div>
    </section>
  );
}
