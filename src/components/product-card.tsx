"use client";

import Link from "next/link";
import { useState } from "react";
import { CatalogueImg } from "@/components/catalogue/catalogue-img";
import { Price } from "@/components/ui/price";
import { t } from "@/content/strings";
import type { CatalogueImage } from "@/lib/catalogue/image";

export interface ProductCardProps {
  href: string;
  title: string;
  garmentName: string;
  /** Server-computed, VAT-inclusive. */
  priceRappen: number;
  priceFrom?: boolean;
  image?: CatalogueImage | null;
  /** Another colour of the design, shown while the card is hovered. */
  hoverImage?: CatalogueImage | null;
  otherGarmentCount?: number;
  priority?: boolean;
}

const SIZES = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

/**
 * The whole card is one link; the title is the accessible name. On hover (like the client
 * demo): the photo lifts and zooms, a second colour of the design fades in, the arrow turns
 * green and the title is underlined. The hover photo only loads once the pointer first enters
 * the card, so grids don't download twice the photos.
 */
export function ProductCard({
  href,
  title,
  garmentName,
  priceRappen,
  priceFrom,
  image,
  hoverImage,
  otherGarmentCount = 0,
  priority,
}: ProductCardProps) {
  const [armed, setArmed] = useState(false);
  return (
    <article
      className="group relative flex h-full flex-col"
      onPointerEnter={() => hoverImage && setArmed(true)}
    >
      <div className="bg-surface-muted relative aspect-square overflow-hidden transition-[transform,box-shadow] duration-300 group-hover:shadow-[0_18px_40px_-22px_rgb(19_62_45/0.55)] motion-safe:group-hover:-translate-y-1">
        <span
          aria-hidden="true"
          className="bg-bg text-fg group-hover:bg-primary group-hover:text-primary-fg absolute top-3 right-3 z-10 flex size-8 items-center justify-center text-sm transition-[color,background-color,transform] duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
        >
          ↗
        </span>
        {image ? (
          <CatalogueImg
            image={image}
            priority={priority}
            sizes={SIZES}
            className="transition-transform duration-500 motion-safe:group-hover:scale-[1.06]"
          />
        ) : (
          <div className="text-fg-muted flex h-full items-center justify-center p-4 text-center text-sm">
            {t.product.noImage}
          </div>
        )}
        {armed && hoverImage && (
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          >
            <CatalogueImg
              image={{ ...hoverImage, alt: "" }}
              priority
              sizes={SIZES}
              className="transition-transform duration-500 motion-safe:group-hover:scale-[1.06]"
            />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3">
        <h3 className="text-fg line-clamp-2 text-base font-bold tracking-[-0.02em]">
          <Link
            href={href}
            className="decoration-red decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0"
          >
            {title}
          </Link>
        </h3>
        <p className="text-fg-muted text-sm">
          {garmentName}
          {otherGarmentCount > 0 && <span> · {t.product.moreStyles(otherGarmentCount)}</span>}
        </p>
        <Price rappen={priceRappen} from={priceFrom} className="text-fg mt-auto pt-1" />
      </div>
    </article>
  );
}
