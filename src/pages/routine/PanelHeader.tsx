import { ChevronDown, CornerUpLeft, Plus, Shuffle } from "lucide-react";
import { type MouseEvent, type Ref, useRef } from "react";
import { popupReloadMenu } from "../../app/appMenu";
import {
  ACCELERATORS,
  type MenuCommand,
  shortcutLabel,
} from "../../app/menuCommands";
import { isMac } from "../../app/platform";
import { emitMenuCommand } from "../../app/useMenuCommands";
import { hostOf } from "../../games/hostOf";
import type { DayStatus } from "../../routine/types";
import { strings } from "../../strings";

/** `CmdOrCtrl+Shift+R` as `aria-keyshortcuts` writes it: `Meta+Shift+R`. */
function ariaShortcut(accelerator: string): string {
  return accelerator.replace("CmdOrCtrl", isMac() ? "Meta" : "Control");
}

function Kbd({ command }: { command: MenuCommand }) {
  return <kbd>{shortcutLabel(ACCELERATORS[command], isMac())}</kbd>;
}

type Common = {
  name: string;
  url: string;
  onReload(): void;
};

type GameProps = Common & {
  kind: "game";
  position: string;
  status: DayStatus | undefined;
  busy: boolean;
  onIgnore(e: MouseEvent<HTMLButtonElement>): void;
  onFinish(e: MouseEvent<HTMLButtonElement>): void;
};

type TrialProps = Common & {
  kind: "trial";
  busy: boolean;
  anotherRef: Ref<HTMLButtonElement>;
  onAnother(e: MouseEvent<HTMLButtonElement>): void;
  onAdd(): void;
  /** Set while the starter pad is open: the trial folds it, Back shows it again. */
  onBack?(): void;
};

type PadTrialProps = Common & {
  kind: "pad-trial";
  loved: number | null;
  added: boolean;
  busy: boolean;
  onAdd(): void;
  onBack(): void;
};

/** The 70 px header over the game: position, name, host, then the labelled actions. */
export function PanelHeader(props: GameProps | TrialProps | PadTrialProps) {
  const chevron = useRef<HTMLButtonElement>(null);

  const openReloadMenu = () => {
    const box = chevron.current?.getBoundingClientRect();
    if (!box) return;
    popupReloadMenu({ x: box.left, y: box.bottom }, emitMenuCommand).catch(
      console.error,
    );
  };

  return (
    <header className="panel-header">
      <span className="pos">
        {props.kind === "game"
          ? props.position
          : props.kind === "trial"
            ? strings.pick.trying
            : strings.starter.trying}
      </span>
      <h1>{props.name}</h1>
      <span className="host">{hostOf(props.url)}</span>
      {props.kind === "pad-trial" && props.loved !== null && (
        <span className="host">{strings.starter.loved(props.loved)}</span>
      )}
      <span className="spacer" />
      <div className="split">
        <button
          type="button"
          className="act"
          aria-keyshortcuts={ariaShortcut(ACCELERATORS.reload)}
          onClick={props.onReload}
        >
          {strings.routine.reload}
          <Kbd command="reload" />
        </button>
        <button
          type="button"
          ref={chevron}
          className="act chevron"
          aria-label={strings.routine.reloadOptions}
          aria-haspopup="menu"
          data-tip={strings.routine.reloadOptions}
          aria-keyshortcuts={ariaShortcut(ACCELERATORS["reload-unblocked"])}
          onClick={openReloadMenu}
        >
          <ChevronDown aria-hidden="true" size={16} />
        </button>
      </div>
      {props.kind === "game" ? (
        <>
          <button
            type="button"
            className="act"
            aria-pressed={props.status === "ignored"}
            aria-keyshortcuts={ariaShortcut(ACCELERATORS.ignore)}
            disabled={props.busy}
            onClick={props.onIgnore}
          >
            {strings.routine.ignore}
            <Kbd command="ignore" />
          </button>
          <button
            type="button"
            className="act go"
            aria-pressed={props.status === "finished"}
            aria-keyshortcuts={ariaShortcut(ACCELERATORS.finished)}
            disabled={props.busy}
            onClick={props.onFinish}
          >
            {strings.routine.finished}
            <Kbd command="finished" />
          </button>
        </>
      ) : props.kind === "pad-trial" ? (
        <>
          <button
            type="button"
            className="act"
            disabled={props.busy || props.added}
            onClick={props.onAdd}
          >
            {props.added ? (
              strings.starter.added
            ) : (
              <>
                <Plus aria-hidden="true" size={16} />
                {strings.starter.add}
              </>
            )}
          </button>
          <button type="button" className="act" onClick={props.onBack}>
            <CornerUpLeft aria-hidden="true" size={16} />
            {strings.starter.back}
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="act"
            ref={props.anotherRef}
            aria-label={strings.pick.another}
            data-tip={strings.pick.another}
            disabled={props.busy}
            onClick={props.onAnother}
          >
            <Shuffle aria-hidden="true" size={16} />
            <span className="label">{strings.pick.another}</span>
          </button>
          <button
            type="button"
            className="act go"
            disabled={props.busy}
            onClick={props.onAdd}
          >
            <Plus aria-hidden="true" size={16} />
            {strings.pick.add}
          </button>
          {props.onBack && (
            <button
              type="button"
              className="act"
              aria-label={strings.starter.back}
              data-tip={strings.starter.back}
              onClick={props.onBack}
            >
              <CornerUpLeft aria-hidden="true" size={16} />
              <span className="label">{strings.starter.back}</span>
            </button>
          )}
        </>
      )}
    </header>
  );
}
