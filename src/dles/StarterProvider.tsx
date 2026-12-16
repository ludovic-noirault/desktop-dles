import { createContext, type ReactNode, useContext } from "react";
import { useRoutine } from "../app/RoutineProvider";
import { type Starter, useStarter } from "./useStarter";

const StarterContext = createContext<Starter | null>(null);

export function useStarterPad(): Starter {
  const value = useContext(StarterContext);
  if (!value) throw new Error("useStarterPad outside StarterProvider");
  return value;
}

// Above the router: the routine page unmounts on the way to Settings, the pad
// must not lose its page with it.
export function StarterProvider({ children }: { children: ReactNode }) {
  const { games } = useRoutine();
  const starter = useStarter(games);
  return (
    <StarterContext.Provider value={starter}>
      {children}
    </StarterContext.Provider>
  );
}
