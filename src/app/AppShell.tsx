import { Outlet } from "@tanstack/react-router";

export function AppShell() {
  return (
    <div className="shell">
      <Outlet />
    </div>
  );
}
