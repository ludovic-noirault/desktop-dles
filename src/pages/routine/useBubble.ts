import { useLayoutEffect, useRef, useState } from "react";
import { type GameInfo, gameUrlKey } from "../../dles/catalog";
import type { useDailyPick } from "../../dles/useDailyPick";
import type { Game } from "../../routine/types";

type Pick = ReturnType<typeof useDailyPick>["pick"];

/** Which synopsis bubble shows: a routine row, the pick card, or none. */
type Bubble = {
  key: string;
  top: number;
  above: boolean;
  // Top of the anchor, where the bubble goes once flipped above it.
  anchorTop: number;
};

/** Placement and content of the synopsis bubble for a routine row or the pick card. */
export function useBubble(args: {
  order: Game[];
  pick: Pick;
  info: ReadonlyMap<string, GameInfo>;
}) {
  const { order, pick, info } = args;
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  // A row near the bottom of the list would push its bubble out of the
  // page (the positioned `.page`): flip it above the row once its
  // real height is known.
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    const page = el?.offsetParent;
    if (!bubble || bubble.above || !el || !(page instanceof HTMLElement))
      return;
    if (el.offsetTop + el.offsetHeight > page.clientHeight) {
      setBubble({ ...bubble, above: true, top: bubble.anchorTop });
    }
  }, [bubble]);

  // The pick keeps the synopsis it was stored with; routine rows use the cache.
  const bubbleGame = bubble?.key.startsWith("row:")
    ? order.find((g) => `row:${g.id}` === bubble.key)
    : undefined;
  const bubbleText = bubble
    ? bubble.key === "pick"
      ? pick && { name: pick.name, synopsis: pick.synopsis }
      : bubbleGame && {
          name: bubbleGame.name,
          synopsis: info.get(gameUrlKey(bubbleGame.url) ?? "")?.synopsis,
        }
    : null;

  // The bubble is positioned inside `.page`: measure the anchor against it,
  // not against whichever ancestor happens to be positioned.
  const showBubble = (key: string, el: HTMLElement, above = false) => {
    const page = el.closest(".page");
    if (!(page instanceof HTMLElement)) return;
    const anchorTop =
      el.getBoundingClientRect().top - page.getBoundingClientRect().top;
    setBubble({
      key,
      top: above ? anchorTop : anchorTop + el.offsetHeight,
      above,
      anchorTop,
    });
  };
  const hideBubble = () => setBubble(null);

  return { bubble, bubbleRef, bubbleGame, bubbleText, showBubble, hideBubble };
}
