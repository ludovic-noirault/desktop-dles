import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installAppMenu } from "./app/appMenu";
import { getDb, RoutineProvider } from "./app/RoutineProvider";
import { applyTheme } from "./app/theme";
import { emitMenuCommand } from "./app/useMenuCommands";
import { StarterProvider } from "./dles/StarterProvider";
import { router } from "./router";
import { StartupGate } from "./startup/StartupGate";
import { getThemeChoice } from "./storage/gamesRepo";
import "./tokens.css";
import "./fonts.css";
import "./styles.css";

// Without this, a file dropped outside a drop zone navigates the webview to it. It lives here,
// not in a component, because the splash, offline and update screens render above the router.
// A drop zone handles its own drop before the event reaches `window`. Only file drags are
// blocked, so text and link drops into inputs keep working.
const preventFileDrag = (event: DragEvent) => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
};
window.addEventListener("dragover", preventFileDrag);
window.addEventListener("drop", preventFileDrag);

// The stored theme is applied before any screen renders, so a forced Light or Dark never flashes
// the system theme. A failure here leaves the system theme and must not stop the app.
getDb().then(getThemeChoice).then(applyTheme).catch(console.error);

installAppMenu(emitMenuCommand).catch(console.error);

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <StartupGate>
      <RoutineProvider>
        <StarterProvider>
          <RouterProvider router={router} />
        </StarterProvider>
      </RoutineProvider>
    </StartupGate>
  </StrictMode>,
);
