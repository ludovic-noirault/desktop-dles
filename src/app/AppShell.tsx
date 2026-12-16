import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMenuCommands } from "./useMenuCommands";

export function AppShell() {
  const navigate = useNavigate();
  const onRoutine = useRouterState({
    select: (s) => s.location.pathname === "/",
  });
  useMenuCommands(
    {
      settings: () => void navigate({ to: "/settings" }),
      routine: () => void navigate({ to: "/" }),
    },
    { hasGame: false, trying: false, onRoutine },
  );
  return (
    <div className="shell">
      <Outlet />
    </div>
  );
}
