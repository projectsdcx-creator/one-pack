import type { PrintArea, Side } from "./geometry";

/* Studio product types, shared by the server (config.ts) and the browser (the studio). */

/** One product in the studio (a studio-enabled garment). */
export interface StudioProduct {
  code: string;
  slug: string;
  name: string;
  /** The sides it can be printed on, in order (a cap has only the front). */
  sides: Side[];
  /** Print area per side. A side the product lacks repeats the other one (never shown). */
  areas: Record<Side, PrintArea>;
  colours: { code: string; name: string; hex: string }[];
  sizes: string[];
  price: { fromRappen: number; varies: boolean };
}

/** Everything the studio page needs: every product, plus what they share. */
export interface StudioCatalogue {
  products: StudioProduct[];
  secondSideSurchargeRappen: number;
  /**
   * Ready-made designs: only those with print-ready artwork. Imported designs have only
   * product photos (a whole garment), which must never be placed on a shirt.
   * `imageUrl` is the artwork that goes on the canvas; `thumbUrl` is for the picker.
   */
  readyDesigns: { id: string; title: string; imageUrl: string; thumbUrl: string }[];
}

/** What the editor works with: one product plus the shared parts. */
export interface StudioConfig extends Omit<StudioProduct, "code" | "slug" | "name"> {
  garment: { code: string; name: string };
  secondSideSurchargeRappen: number;
  readyDesigns: StudioCatalogue["readyDesigns"];
}

export function configFor(catalogue: StudioCatalogue, product: StudioProduct): StudioConfig {
  return {
    sides: product.sides,
    areas: product.areas,
    colours: product.colours,
    sizes: product.sizes,
    price: product.price,
    garment: { code: product.code, name: product.name },
    secondSideSurchargeRappen: catalogue.secondSideSurchargeRappen,
    readyDesigns: catalogue.readyDesigns,
  };
}
