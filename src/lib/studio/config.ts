import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { visibleDesign, visibleListing } from "@/lib/catalogue/queries";
import { db } from "@/lib/db";
import { priceRange } from "@/lib/pricing";
import { getSetting } from "@/lib/settings-db";
import type { Side } from "./geometry";
import type { StudioCatalogue, StudioProduct } from "./products";

export type { StudioCatalogue, StudioConfig, StudioProduct } from "./products";

/**
 * Every studio-enabled garment with at least one print area, colour and size. Garment-agnostic:
 * enabling another garment with print areas (admin or seed) puts it in the studio.
 */
export async function getStudioConfig(): Promise<StudioCatalogue | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOGUE_TAG);

  const [garments, surcharge, designs] = await Promise.all([
    db.garment.findMany({
      where: { studioEnabled: true, active: true },
      orderBy: { sortOrder: "asc" },
      select: {
        code: true,
        slug: true,
        name: true,
        basePriceRappen: true,
        printAreas: { select: { side: true, widthMm: true, heightMm: true } },
        variants: {
          where: { active: true, colour: { active: true } },
          select: {
            priceDeltaRappen: true,
            colour: { select: { code: true, name: true, hex: true, sortOrder: true } },
            size: { select: { code: true, sortOrder: true, active: true } },
          },
        },
      },
    }),
    getSetting("pricing.secondSideSurchargeRappen"),
    db.design.findMany({
      where: { ...visibleDesign, artworkUrl: { not: null }, listings: { some: visibleListing } },
      orderBy: { title: "asc" },
      take: 60,
      select: { id: true, title: true, artworkUrl: true, previewUrl: true },
    }),
  ]);

  const products: StudioProduct[] = [];
  for (const garment of garments) {
    const area = (side: Side) => garment.printAreas.find((a) => a.side === side);
    const sides = (["FRONT", "BACK"] as const).filter((s) => area(s));
    if (sides.length === 0) continue;
    const front = area("FRONT") ?? area("BACK")!;
    const back = area("BACK") ?? front;
    const colours = [...new Map(garment.variants.map((v) => [v.colour.code, v.colour])).values()]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ code, name, hex }) => ({ code, name, hex }));
    const sizes = [
      ...new Map(garment.variants.filter((v) => v.size.active).map((v) => [v.size.code, v.size])).values(),
    ]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => s.code);
    if (colours.length === 0 || sizes.length === 0) continue;
    products.push({
      code: garment.code,
      slug: garment.slug,
      name: garment.name,
      sides,
      areas: {
        FRONT: { widthMm: front.widthMm, heightMm: front.heightMm },
        BACK: { widthMm: back.widthMm, heightMm: back.heightMm },
      },
      colours,
      sizes,
      price: priceRange(
        garment.basePriceRappen,
        garment.variants.map((v) => v.priceDeltaRappen),
      ),
    });
  }
  if (products.length === 0) return null;

  return {
    products,
    secondSideSurchargeRappen: surcharge,
    readyDesigns: designs.map((d) => ({
      id: d.id,
      title: d.title,
      imageUrl: d.artworkUrl!,
      thumbUrl: d.previewUrl ?? d.artworkUrl!,
    })),
  };
}
