import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { dayParts } from "../routine/day";
import { strings } from "../strings";
import { useRoutine } from "./RoutineProvider";

const STUB_COUNT = 12;

/** The slate board that binds the window's left edge: the binding, the stubs of torn pages, then the page that hangs below. */
export function Board({ children }: { children: ReactNode }) {
  const { state } = useRoutine();
  return (
    <>
      <div className="binding">
        <span className="binding-name">{strings.appName}</span>
        <span className="binding-year">{dayParts(state.day).year}</span>
        <Link to="/settings" className="binding-link">
          {strings.nav.settings}
        </Link>
      </div>
      <div className="stubs" aria-hidden="true">
        {Array.from({ length: STUB_COUNT }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static decoration
          <i key={i} />
        ))}
      </div>
      <div className="page">{children}</div>
    </>
  );
}
