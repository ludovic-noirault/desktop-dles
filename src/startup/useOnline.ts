import { useEffect, useState } from "react";
import { fetchProbe, isOnline } from "./network";

// `offline` is trusted at once; `online` is re-checked, because the event fires
// on a link-up that may still have no route out.
export function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    // A newer event supersedes a probe still in flight.
    let latest = 0;
    const onOffline = () => {
      latest++;
      setOnline(false);
    };
    const onOnline = () => {
      const mine = ++latest;
      isOnline(fetchProbe).then((ok) => {
        if (mine === latest) setOnline(ok);
      });
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  return online;
}
