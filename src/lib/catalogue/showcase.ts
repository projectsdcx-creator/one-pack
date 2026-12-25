import type { ProductCardData } from "./queries";

/** "Wales (2)" and "Wales (1)" are the same idea for a showcase. */
function baseTitle(title: string): string {
  return title
    .replace(/\s*\(\d+\)\s*$/, "")
    .trim()
    .toLowerCase();
}

/**
 * Up to `count` cards with a photo for a home-page row. Designs staff marked "featured" come
 * first (the `prefer` garment's first); the rest follow with garments taking turns, newest first
 * within each. Near-duplicate titles are skipped, so a row isn't eight of the same sweatshirt.
 */
export function mixedCards(
  cards: ProductCardData[],
  count: number,
  opts: { prefer?: string } = {},
): ProductCardData[] {
  const withPhoto = cards.filter((c) => c.image);
  const preferred = (c: ProductCardData) => Number(c.garmentName === opts.prefer);

  const picked: ProductCardData[] = [];
  const seen = new Set<string>();
  const take = (card: ProductCardData) => {
    const key = baseTitle(card.title);
    if (seen.has(key) || picked.length >= count) return false;
    seen.add(key);
    picked.push(card);
    return true;
  };

  // 1. Featured, preferred garment first (sort is stable, so newest order is kept).
  for (const card of withPhoto.filter((c) => c.featured).sort((a, b) => preferred(b) - preferred(a))) {
    take(card);
  }

  // 2. Everything else, garments taking turns.
  const queues = new Map<string, ProductCardData[]>();
  for (const card of withPhoto) {
    if (card.featured) continue;
    const queue = queues.get(card.garmentName) ?? [];
    queue.push(card);
    queues.set(card.garmentName, queue);
  }
  const order = [...queues.keys()].sort((a, b) => Number(b === opts.prefer) - Number(a === opts.prefer));
  while (picked.length < count && order.some((g) => queues.get(g)!.length > 0)) {
    for (const garment of order) {
      const queue = queues.get(garment)!;
      while (queue.length > 0 && !take(queue.shift()!)) {
        // skip near-duplicates
      }
      if (picked.length >= count) break;
    }
  }
  return picked;
}
