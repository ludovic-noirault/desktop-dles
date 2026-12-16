import { useEffect, useRef, useState } from "react";
import { getDb } from "../../app/RoutineProvider";
import { applyTheme } from "../../app/theme";
import {
  type ThemeChoice as Choice,
  getThemeChoice,
  setThemeChoice,
} from "../../storage/gamesRepo";
import { strings } from "../../strings";

const OPTIONS: { value: Choice; label: string }[] = [
  { value: "system", label: strings.settings.themeSystem },
  { value: "light", label: strings.settings.themeLight },
  { value: "dark", label: strings.settings.themeDark },
];

export function ThemeSetting() {
  const [choice, setChoice] = useState<Choice>("system");

  useEffect(() => {
    getDb().then(getThemeChoice).then(setChoice).catch(console.error);
  }, []);

  // A second click while the window theme is changing would race the first.
  const inFlight = useRef(false);

  const choose = async (next: Choice) => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      // Saved first, so what the window shows is what the next launch restores.
      // The choice shows only once both steps worked: a failure keeps the old one.
      await setThemeChoice(await getDb(), next);
      await applyTheme(next);
      setChoice(next);
    } catch (err) {
      console.error(err);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <section className="theme-choice">
      <fieldset>
        <legend>{strings.settings.appearance}</legend>
        <div className="theme-segments">
          {OPTIONS.map((o) => (
            <label key={o.value}>
              <input
                type="radio"
                name="theme"
                value={o.value}
                checked={choice === o.value}
                onChange={() => choose(o.value)}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
