import { describe, expect, it } from "vitest";
import type { ProductCardData } from "../queries";
import { mixedCards } from "../showcase";

const card = (title: string, garmentName: string, image = true, featured = false): ProductCardData => ({
  href: `/p/${garmentName}/${title}`,
  title,
  garmentName,
  priceRappen: 4999,
  priceFrom: false,
  image: image ? { src: `${title}.webp`, alt: title } : null,
  otherGarmentCount: 0,
  createdAt: "2026-12-01T00:00:00.000Z",
  featured,
});

describe("mixedCards", () => {
  const cards = [
    card("Wales (2)", "Sweatshirt"),
    card("Wales (1)", "Sweatshirt"),
    card("Greece", "Sweatshirt"),
    card("Tiger", "T-Shirt"),
    card("No photo", "Cap", false),
    card("Lion", "T-Shirt"),
    card("Afro", "Cap"),
  ];

  it("lets garments take turns and skips near-duplicate titles and cards without a photo", () => {
    expect(mixedCards(cards, 5).map((c) => c.title)).toEqual([
      "Wales (2)",
      "Tiger",
      "Afro",
      "Greece",
      "Lion",
    ]);
  });

  it("can start each round with a preferred garment", () => {
    expect(mixedCards(cards, 3, { prefer: "T-Shirt" }).map((c) => c.title)).toEqual([
      "Tiger",
      "Wales (2)",
      "Afro",
    ]);
  });

  it("returns fewer when there aren't enough", () => {
    expect(mixedCards(cards, 50)).toHaveLength(5);
    expect(mixedCards([], 4)).toEqual([]);
  });

  it("puts featured designs first, the preferred garment's first", () => {
    const withFeatured = [
      ...cards,
      card("Featured cap", "Cap", true, true),
      card("Featured tee", "T-Shirt", true, true),
      card("Featured, no photo", "T-Shirt", false, true),
    ];
    expect(mixedCards(withFeatured, 4, { prefer: "T-Shirt" }).map((c) => c.title)).toEqual([
      "Featured tee",
      "Featured cap",
      "Tiger",
      "Wales (2)",
    ]);
  });
});
