import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { dayParts } from "../routine/day";
import { strings } from "../strings";
import { useRoutine } from "./RoutineProvider";

const STUB_COUNT = 12;

/** The slate board that binds the window's left edge: the binding, the stubs of torn pages, then the page that hangs below. */
export function Board({
  children,
  pageClass,
  sheet,
  stub,
  settingsLink = true,
}: {
  children: ReactNode;
  // Extra classes of the page that hangs below the binding.
  pageClass?: string;
  // The page that just tore off, drawn over `children` while it leaves.
  sheet?: ReactNode;
  // A broken tear leaves a ragged strip of today's paper under the binding.
  stub?: boolean;
  // Off on the Settings page, where the link would point at itself.
  settingsLink?: boolean;
}) {
  const { state } = useRoutine();
  return (
    <>
      <div className="binding">
        <span className="binding-name">{strings.appName}</span>
        <span className="binding-year">{dayParts(state.day).year}</span>
        {settingsLink && (
          <Link to="/settings" className="binding-link">
            {strings.nav.settings}
          </Link>
        )}
      </div>
      <div className="stubs" aria-hidden="true">
        {Array.from({ length: STUB_COUNT }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static decoration
          <i key={i} />
        ))}
      </div>
      <div className={sheet ? "page-slot tearing" : "page-slot"}>
        <div className={pageClass ? `page ${pageClass}` : "page"}>
          {children}
        </div>
        {stub && <div className="stub" aria-hidden="true" />}
        {sheet}
      </div>
    </>
  );
}
