"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { t } from "@/content/strings";
import { configFor, type StudioCatalogue } from "@/lib/studio/products";
import type { StudioFont } from "./studio-app";

// Fabric.js only runs in the browser and is heavy: load it on /studio only.
const StudioApp = dynamic(() => import("./studio-app").then((m) => m.StudioApp), {
  ssr: false,
  loading: () => (
    <p className="text-fg-muted py-24 text-center" role="status">
      {t.studio.loading}
    </p>
  ),
});

/**
 * Holds the chosen product. Each product gets a fresh editor (its own print areas and sides);
 * the studio asks before switching away from a design. The colour carries over when the new
 * product has it. The address keeps ?product=<slug>, so a product can be linked to.
 */
export function StudioLoader({
  catalogue,
  initialSlug,
  fonts,
}: {
  catalogue: StudioCatalogue;
  initialSlug?: string;
  fonts: StudioFont[];
}) {
  const products = catalogue.products;
  const [code, setCode] = useState(() => (products.find((p) => p.slug === initialSlug) ?? products[0]).code);
  const [colourCode, setColourCode] = useState<string | undefined>();
  const product = products.find((p) => p.code === code) ?? products[0];

  return (
    <StudioApp
      key={product.code}
      config={configFor(catalogue, product)}
      fonts={fonts}
      products={products.map((p) => ({ code: p.code, name: p.name, colours: p.colours, sides: p.sides }))}
      initialColour={colourCode}
      onProductChange={(next, colour) => {
        const p = products.find((x) => x.code === next);
        if (!p) return;
        setColourCode(colour);
        setCode(p.code);
        window.history.replaceState(null, "", `?product=${encodeURIComponent(p.slug)}`);
      }}
    />
  );
}
