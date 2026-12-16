import { useEffect, useState } from "react";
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

export function ThemeChoice() {
  const [choice, setChoice] = useState<Choice>("system");

  useEffect(() => {
    getDb().then(getThemeChoice).then(setChoice).catch(console.error);
  }, []);

  const choose = async (next: Choice) => {
    setChoice(next);
    try {
      await applyTheme(next);
      await setThemeChoice(await getDb(), next);
    } catch (err) {
      console.error(err);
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
