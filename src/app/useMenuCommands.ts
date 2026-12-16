import { useEffect, useRef } from "react";
import { type MenuCommand, routeCommand } from "./menuCommands";

type Listener = (command: MenuCommand) => void;
const listeners = new Set<Listener>();

/** What the native menu calls; every mounted `useMenuCommands` hears it. */
export function emitMenuCommand(command: MenuCommand) {
  for (const listener of listeners) listener(command);
}

/**
 * Runs `handlers` when the app menu fires a command that `routeCommand` lets through.
 * `ctx` is read at fire time, so it never goes stale.
 */
export function useMenuCommands(
  handlers: Partial<Record<MenuCommand, () => void>>,
  ctx: { hasGame: boolean; trying: boolean; onRoutine: boolean },
) {
  const latest = useRef({ handlers, ctx });
  latest.current = { handlers, ctx };
  useEffect(() => {
    const listener: Listener = (command) => {
      const routed = routeCommand(command, latest.current.ctx);
      if (routed) latest.current.handlers[routed]?.();
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
}
