const channel = (hex: string, start: number) => {
  const v = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(hex))
    throw new Error(`Expected #rrggbb, got ${hex}`);
  return (
    0.2126 * channel(hex, 1) +
    0.7152 * channel(hex, 3) +
    0.0722 * channel(hex, 5)
  );
};

/** WCAG 2 contrast ratio between two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

type TokenMap = Record<string, string>;

const declarations = (block: string): TokenMap => {
  const out: TokenMap = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
    out[m[1]] = m[2].trim();
  return out;
};

/** Reads the `:root` tokens and the dark overrides inside `prefers-color-scheme: dark`. */
export function readTokens(css: string): { light: TokenMap; dark: TokenMap } {
  const darkStart = css.indexOf("@media (prefers-color-scheme: dark)");
  if (darkStart < 0) throw new Error("tokens.css has no dark scheme block");
  const light = declarations(
    css.slice(0, darkStart).match(/:root\s*{([^}]*)}/)?.[1] ?? "",
  );
  const dark = declarations(
    css.slice(darkStart).match(/:root\s*{([^}]*)}/)?.[1] ?? "",
  );
  return { light, dark: { ...light, ...dark } };
}
