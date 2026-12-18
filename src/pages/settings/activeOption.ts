/**
 * Returns the index of the next enabled option from `current` in the direction
 * of `step`, wrapping around, or -1 when every option is disabled.
 *
 * Starting from -1 (nothing highlighted) the first press lands on the first
 * option going down and on the last one going up, as a listbox does.
 */
export function nextActive(
  disabled: readonly boolean[],
  current: number,
  step: 1 | -1,
): number {
  const count = disabled.length;
  if (count === 0) return -1;

  const origin = current === -1 ? (step === 1 ? -1 : count) : current;
  for (let offset = 1; offset <= count; offset++) {
    const candidate = (((origin + step * offset) % count) + count) % count;
    if (!disabled[candidate]) return candidate;
  }
  return -1;
}
