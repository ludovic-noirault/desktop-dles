import { ChevronDown, Plus, Shuffle } from "lucide-react";
import { type MouseEvent, type Ref, useRef } from "react";
import { popupReloadMenu } from "../../app/appMenu";
import {
  ACCELERATORS,
  type MenuCommand,
  shortcutLabel,
} from "../../app/menuCommands";
import { emitMenuCommand } from "../../app/useMenuCommands";
import { hostOf } from "../../routine/routine";
import type { DayStatus } from "../../routine/types";
import { strings } from "../../strings";

const mac = navigator.userAgent.includes("Mac");

/** `CmdOrCtrl+Shift+R` as `aria-keyshortcuts` writes it: `Meta+Shift+R`. */
function ariaShortcut(accelerator: string): string {
  return accelerator.replace("CmdOrCtrl", mac ? "Meta" : "Control");
}

function Kbd({ command }: { command: MenuCommand }) {
  return <kbd>{shortcutLabel(ACCELERATORS[command], mac)}</kbd>;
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
};

/** The 70 px header over the game: position, name, host, then the labelled actions. */
export function PanelHeader(props: GameProps | TrialProps) {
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
        {props.kind === "game" ? props.position : strings.pick.trying}
      </span>
      <h1>{props.name}</h1>
      <span className="host">{hostOf(props.url)}</span>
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
      ) : (
        <>
          <button
            type="button"
            className="act"
            ref={props.anotherRef}
            disabled={props.busy}
            onClick={props.onAnother}
          >
            <Shuffle aria-hidden="true" size={16} />
            {strings.pick.another}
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
        </>
      )}
    </header>
  );
}
