/**
 * Pause buttons on the moving parts of the shop, switched off on 2026-12-28 at Pikfusion's
 * request (docs/decisions.md). Everything still pauses while the pointer is over it or it has
 * keyboard focus, and stands still for visitors who ask for reduced motion.
 *
 * Set this to true to bring them all back. They sit:
 * - Ticker at the top of every page: right end of the green bar (src/components/layout/ticker.tsx)
 * - Home hero, the changing photos: bottom-left corner of the photo board
 *   (src/components/home/hero-rotator.tsx)
 * - Home photo strip (two rows): top right, above the rows (src/components/catalogue/photo-marquee.tsx)
 * - Shop, the changing garment cards: right end of the line above the cards, "Pause changing
 *   designs" (src/components/catalogue/shop-showcase.tsx)
 * Not affected: "Resume changing designs" on a shop card whose colour was picked.
 */
export const SHOW_PAUSE_BUTTONS = false;
