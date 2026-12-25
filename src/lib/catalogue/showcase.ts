import type { ProductCardData } from "./queries";

/** "Wales (2)" and "Wales (1)" are the same idea for a showcase. */
function baseTitle(title: string): string {
  return title
    .replace(/\s*\(\d+\)\s*$/, "")
    .trim()
    .toLowerCase();
}

/**
 * Up to `count` cards with a photo for a home-page row: garments take turns (newest first
 * within each), and near-duplicate titles are skipped, so a row isn't eight of the same
 * sweatshirt. `prefer` puts one garment's cards first in each round (e.g. the hero's T-shirts).
 */
export function mixedCards(
  cards: ProductCardData[],
  count: number,
  opts: { prefer?: string } = {},
): ProductCardData[] {
  const queues = new Map<string, ProductCardData[]>();
  for (const card of cards) {
    if (!card.image) continue;
    const queue = queues.get(card.garmentName) ?? [];
    queue.push(card);
    queues.set(card.garmentName, queue);
  }
  const order = [...queues.keys()].sort((a, b) => Number(b === opts.prefer) - Number(a === opts.prefer));

  const picked: ProductCardData[] = [];
  const seen = new Set<string>();
  while (picked.length < count && order.some((g) => queues.get(g)!.length > 0)) {
    for (const garment of order) {
      const queue = queues.get(garment)!;
      while (queue.length > 0) {
        const card = queue.shift()!;
        const key = baseTitle(card.title);
        if (seen.has(key)) continue;
        seen.add(key);
        picked.push(card);
        break;
      }
      if (picked.length === count) break;
    }
  }
  return picked;
}
