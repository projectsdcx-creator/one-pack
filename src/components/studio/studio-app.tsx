"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { addCustomisationToCart } from "@/lib/cart/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ColourSwatches } from "@/components/ui/colour-swatches";
import { Checkbox, Select } from "@/components/ui/field";
import { t } from "@/content/strings";
import { contrastRatio, mostReadable } from "@/lib/color";
import { cn } from "@/lib/cn";
import { formatChf } from "@/lib/money";
import { layerDpiRating, pxToCm, PRESETS_BY_SIDE, type PresetId, type Side } from "@/lib/studio/geometry";
import type { StudioConfig, StudioProduct } from "@/lib/studio/products";
import { sizeLabel } from "@/lib/sizes";
import { MiniPreview } from "./mini-preview";
import { garmentArt, garmentSvg, mockupPng } from "./shirt-art";
import { ShirtStage } from "./shirt-stage";
import { errorMessage, uploadFile } from "./upload-client";
import { useFabricStudio, type LayerInfo } from "./use-fabric-studio";
import { useInView } from "./use-in-view";

export interface StudioFont {
  id: string;
  label: string;
  /** CSS font-family from next/font (hashed name + fallback). */
  family: string;
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const TEXT_SWATCHES = [
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#ffffff" },
  { name: "Cream", hex: "#f6f1e7" },
  { name: "Dark green", hex: "#1f3d2b" },
  { name: "Red", hex: "#b3261e" },
  { name: "Yellow", hex: "#f5c518" },
];

/** Reads the pixel width of a raster file; SVGs are vectors (null). */
async function measure(file: File, url: string): Promise<number | null> {
  if (file.type === "image/svg+xml") return null;
  const img = new Image();
  img.src = url;
  await img.decode();
  return img.naturalWidth;
}

/** Products to choose from in the picker. */
export type ProductChoice = Pick<StudioProduct, "code" | "name" | "colours" | "sides">;

export function StudioApp({
  config,
  fonts,
  products,
  initialColour,
  onProductChange,
}: {
  config: StudioConfig;
  fonts: StudioFont[];
  products: ProductChoice[];
  initialColour?: string;
  onProductChange: (code: string, colourCode: string) => void;
}) {
  const art = garmentArt(config.garment.code);
  const SIDES = config.sides;
  const [colourCode, setColourCode] = useState(
    config.colours.some((c) => c.code === initialColour) ? initialColour! : (config.colours[0]?.code ?? ""),
  );
  const colour = config.colours.find((c) => c.code === colourCode) ?? config.colours[0];
  const garmentHex = colour?.hex ?? "#ffffff";
  const studio = useFabricStudio({ areas: config.areas, garmentHex, fonts, initialSide: SIDES[0] });
  // Product picked while the design has layers: confirm before starting a new design.
  const [pendingProduct, setPendingProduct] = useState<string | null>(null);
  const hasLayers = SIDES.some((s) => studio.layers[s].length > 0);
  const pickProduct = (code: string) => {
    if (code === config.garment.code) return setPendingProduct(null);
    if (hasLayers) return setPendingProduct(code);
    onProductChange(code, colourCode);
  };
  // Caps and bags: only centred placement makes sense.
  const presetsFor = (s: Side): PresetId[] =>
    config.garment.code === "CAP" || config.garment.code === "BAG" ? ["centre"] : PRESETS_BY_SIDE[s];
  const [uploadError, setUploadError] = useState<string | null>(null);
  /** Upload state per image layer; absent = done (or not an upload). */
  const [uploads, setUploads] = useState<Record<string, "uploading" | "failed">>({});
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" | "error"; message?: string }>({
    state: "idle",
  });
  const [acceptBlurry, setAcceptBlurry] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editorHelpId = useId();

  // Load the studio fonts before they are drawn on the canvas.
  useEffect(() => {
    // A rejected load (e.g. no local Arial for the metric fallback face, common on Android and
    // Linux) is harmless: the web font itself still loads. Catch it so it isn't reported as an error.
    for (const f of fonts) document.fonts.load(`72px ${f.family}`).catch(() => {});
  }, [fonts]);

  const allLayers = [...studio.layers.FRONT, ...studio.layers.BACK];
  const blurry = allLayers.filter((l) => layerDpiRating(l.dpi) === "blurry");
  const usedSides = SIDES.filter((s) => studio.layers[s].length > 0);
  const total = config.price.fromRappen + (usedSides.length > 1 ? config.secondSideSurchargeRappen : 0);

  const aspectOf = (s: Side) => config.areas[s].widthMm / config.areas[s].heightMm;
  // Phones: a live thumbnail of the design while the editor is scrolled away.
  const editorArea = useRef<HTMLDivElement>(null);
  const editorOnScreen = useInView(editorArea);

  const onFile = async (file: File | undefined) => {
    setUploadError(null);
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) return setUploadError(t.studio.fileWrongType);
    if (file.size > MAX_UPLOAD_BYTES) return setUploadError(t.studio.fileTooBig);
    const url = URL.createObjectURL(file);
    let layerId: string;
    try {
      // Show the image straight away from the local file; the upload runs in the background.
      const naturalWidthPx = await measure(file, url);
      layerId = await studio.addImage(url, { kind: "image", label: file.name.slice(0, 40), naturalWidthPx });
    } catch {
      setUploadError(t.studio.fileUnreadable);
      URL.revokeObjectURL(url);
      return;
    }
    setUploads((u) => ({ ...u, [layerId]: "uploading" }));
    try {
      const { uploadId, widthPx } = await uploadFile(file);
      studio.setLayerUpload(layerId, uploadId, widthPx);
      setUploads((u) => Object.fromEntries(Object.entries(u).filter(([id]) => id !== layerId)));
    } catch (err) {
      setUploads((u) => ({ ...u, [layerId]: "failed" }));
      setUploadError((err as Error).message);
    }
  };

  // One size only (a bag): chosen already.
  const [size, setSize] = useState<string | null>(config.sizes.length === 1 ? config.sizes[0] : null);
  const router = useRouter();
  const pendingUploads = allLayers.filter((l) => uploads[l.layerId] === "uploading").length;
  const failedUploads = allLayers.filter((l) => uploads[l.layerId] === "failed").length;
  const saveBlocker =
    usedSides.length === 0
      ? t.studio.noLayers
      : !size
        ? t.studio.chooseSize
        : pendingUploads > 0
          ? t.studio.waitForUploads
          : failedUploads > 0
            ? t.studio.removeFailedUploads
            : blurry.length > 0 && !acceptBlurry
              ? t.studio.acceptFirst
              : null;

  const onSave = async () => {
    if (saveBlocker || !size) return;
    setSave({ state: "saving" });
    const design = studio.exportDesign(colourCode, config.garment.code, acceptBlurry);
    try {
      // Cart pictures: each used side as the whole shirt in its colour, with the print on it.
      const snapshots = Object.fromEntries(
        await Promise.all(
          usedSides.map(async (s) => [
            s,
            await mockupPng(art, s, garmentHex, studio.renderSide(s, 0.5), aspectOf(s)),
          ]),
        ),
      );
      const res = await fetch("/api/customisations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ design, snapshots }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      const { id } = (await res.json()) as { id: string };
      // Only the design id and the size go to the cart; the server prices it (rule 5.1).
      const form = new FormData();
      form.set("customisationId", id);
      form.set("sizeCode", size);
      const added = await addCustomisationToCart({ ok: false }, form);
      if (!added.ok) throw new Error(added.message);
      setSave({ state: "saved", message: t.studio.saved });
      router.push("/cart");
    } catch (err) {
      setSave({ state: "error", message: (err as Error).message });
    }
  };

  const onEditorKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!studio.selected || (e.target as HTMLElement).tagName === "TEXTAREA") return;
    const step = e.shiftKey ? 20 : 2;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      studio.nudge(...moves[e.key]);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      studio.remove(studio.selected.layerId);
    } else if (e.key === "Escape") {
      studio.select(null);
    }
  };

  const chooseColour = (code: string) => {
    setColourCode(code);
    const hex = config.colours.find((c) => c.code === code)?.hex;
    if (hex) studio.setGarmentHex(hex);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {/* ── Editor on the garment ── */}
      <div className="flex min-w-0 flex-col gap-6">
        {products.length > 1 && (
          <ProductPicker
            products={products}
            current={config.garment.code}
            colourCode={colourCode}
            onPick={pickProduct}
          />
        )}
        {pendingProduct && (
          <div
            role="alert"
            className="rounded-card border-primary bg-primary-soft flex flex-wrap items-center gap-3 border p-4"
          >
            <p className="min-w-0 flex-1">
              <strong className="block">
                {t.studio.switchTitle(products.find((p) => p.code === pendingProduct)?.name ?? "")}
              </strong>
              <span className="text-fg-muted text-sm">{t.studio.switchBody}</span>
            </p>
            <Button size="md" onClick={() => onProductChange(pendingProduct, colourCode)}>
              {t.studio.switchConfirm}
            </Button>
            <Button size="md" variant="secondary" onClick={() => setPendingProduct(null)}>
              {t.studio.switchCancel}
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div
            role="tablist"
            aria-label={t.studio.sideTabs}
            className="bg-surface-muted rounded-control inline-flex p-1"
          >
            {SIDES.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={studio.side === s}
                onClick={() => studio.setSide(s)}
                className={cn(
                  "text-primary rounded-control h-10 px-5 font-semibold",
                  studio.side === s && "bg-primary text-primary-fg",
                )}
              >
                {t.studio.sides[s]}
                {studio.layers[s].length > 0 && (
                  <span className="ml-1 text-sm">({studio.layers[s].length})</span>
                )}
              </button>
            ))}
          </div>
          <ColourSwatches
            name="garment-colour"
            legend={`${t.studio.garmentColour}: ${colour?.name ?? ""}`}
            colours={config.colours}
            value={colourCode}
            onValueChange={chooseColour}
            size="sm"
          />
        </div>

        {/* Tool rail beside the workbench (above it on phones), like dinschrift.ch's designer. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div
            role="group"
            aria-label={t.studio.add}
            className="grid grid-cols-3 gap-2 sm:w-24 sm:grid-cols-1"
          >
            <ToolTile icon="text" label={t.studio.addText} onClick={studio.addText} />
            <ToolTile icon="image" label={t.studio.uploadImage} onClick={() => fileInput.current?.click()} />
            {config.readyDesigns.length > 0 && (
              <ToolTile
                icon="designs"
                label={t.studio.readyDesigns}
                onClick={() => {
                  const el = document.getElementById("studio-designs");
                  el?.scrollIntoView({ block: "start" });
                  el?.querySelector("button")?.focus({ preventScroll: true });
                }}
              />
            )}
            <input
              ref={fileInput}
              type="file"
              accept={UPLOAD_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          {/* The editor sits on a flat shirt in the chosen colour, as on dinschrift.ch. */}
          <div
            ref={editorArea}
            // The whole garment fits the screen height on laptops.
            className="w-full min-w-0"
            style={{
              maxWidth: `min(36rem, calc((100svh - 6rem) * ${(art.view.width / art.view.height).toFixed(3)}))`,
            }}
          >
            {SIDES.map((s) => (
              <div
                key={s}
                role="tabpanel"
                hidden={studio.side !== s}
                aria-label={t.studio.editorLabel(
                  t.studio.sides[s],
                  config.areas[s].widthMm / 10,
                  config.areas[s].heightMm / 10,
                )}
              >
                <ShirtStage
                  art={art}
                  side={s}
                  garmentHex={garmentHex}
                  widthCm={config.areas[s].widthMm / 10}
                  heightCm={config.areas[s].heightMm / 10}
                >
                  <div
                    // "application": the arrow keys move the selected layer instead of scrolling the page.
                    role="application"
                    aria-roledescription="design editor"
                    tabIndex={0}
                    onKeyDown={onEditorKey}
                    aria-describedby={editorHelpId}
                    aria-label={t.studio.editorLabel(
                      t.studio.sides[s],
                      config.areas[s].widthMm / 10,
                      config.areas[s].heightMm / 10,
                    )}
                    className="size-full"
                  >
                    <canvas ref={studio.bindCanvas(s)} data-side={s} />
                  </div>
                </ShirtStage>
              </div>
            ))}
          </div>
        </div>
        <p id={editorHelpId} className="text-fg-muted text-sm sm:pl-27">
          {t.studio.editorHelp} {t.studio.uploadHint}
        </p>
        {uploadError && <Alert tone="danger">{uploadError}</Alert>}
        {!editorOnScreen && studio.layers[studio.side].length > 0 && (
          <MiniPreview
            side={studio.side}
            sideName={t.studio.sides[studio.side]}
            renderSide={studio.renderSide}
            renderTick={studio.renderTick}
            garmentHex={garmentHex}
            aspect={aspectOf(studio.side)}
            onOpen={() =>
              editorArea.current?.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                block: "center",
              })
            }
          />
        )}
      </div>

      {/* ── Tools ── */}
      {/* One panel: designs, layers, the selected layer, then price and order. */}
      <aside className="rounded-card border-border bg-surface divide-border flex flex-col divide-y self-start overflow-hidden border">
        {config.readyDesigns.length > 0 && (
          <section id="studio-designs" aria-labelledby="designs-heading" className="scroll-mt-4 p-5">
            <h2 id="designs-heading" className="text-xl">
              {t.studio.readyDesigns}
            </h2>
            <p className="text-fg-muted mt-1 text-sm">{t.studio.readyDesignsHint}</p>
            <ul className="mt-3 grid max-h-52 grid-cols-4 gap-2 overflow-y-auto">
              {config.readyDesigns.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() =>
                      void studio.addImage(d.imageUrl, {
                        kind: "design",
                        label: d.title,
                        designId: d.id,
                        naturalWidthPx: null,
                      })
                    }
                    className="rounded-control border-border bg-surface-muted hover:border-primary aspect-square w-full overflow-hidden border transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />
                    <span className="sr-only">{t.studio.addDesign(d.title)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <LayersPanel
          layers={studio.layers[studio.side]}
          selectedId={studio.selected?.layerId ?? null}
          studio={studio}
          uploads={uploads}
        />

        <PropertiesPanel
          layer={studio.selected}
          studio={studio}
          fonts={fonts}
          garmentHex={garmentHex}
          presets={studio.selected ? presetsFor(studio.selected.side) : []}
        />

        <section aria-labelledby="price-heading" className="bg-surface-muted p-5">
          <h2 id="price-heading" className="text-xl">
            {t.studio.priceTitle}
          </h2>
          {blurry.length > 0 && (
            <div className="mt-3 flex flex-col gap-2">
              <Alert tone="danger" title={t.studio.blurry}>
                {blurry.map((l) => l.label).join(", ")}. {t.studio.blurryHelp}
              </Alert>
              <Checkbox
                label={t.studio.acceptBlurry}
                checked={acceptBlurry}
                onChange={(e) => setAcceptBlurry(e.target.checked)}
              />
            </div>
          )}
          <dl className="mt-3 flex flex-col gap-1 text-sm">
            <div className="flex justify-between">
              <dt>{config.garment.name}</dt>
              <dd className="tabular-nums">{formatChf(config.price.fromRappen)}</dd>
            </div>
            {usedSides.length > 1 && (
              <div className="flex justify-between">
                <dt>{t.studio.secondSideLabel}</dt>
                <dd className="tabular-nums">{formatChf(config.secondSideSurchargeRappen)}</dd>
              </div>
            )}
            <div className="border-border-strong/40 mt-2 flex items-baseline justify-between border-t pt-3 font-semibold">
              <dt className="text-base">{t.studio.total}</dt>
              <dd className="text-primary font-display text-2xl tracking-tight tabular-nums">
                {formatChf(total)}{" "}
                <span className="text-fg-muted font-sans text-sm font-normal tracking-normal">
                  {t.price.inclVat}
                </span>
              </dd>
            </div>
          </dl>
          <fieldset className="mt-4">
            <legend className="mb-2 text-sm font-semibold">{t.studio.size}</legend>
            <div className="flex flex-wrap gap-2">
              {config.sizes.map((code) => (
                <label key={code} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="studio-size"
                    value={code}
                    checked={size === code}
                    onChange={() => setSize(code)}
                    className="peer sr-only"
                  />
                  <span className="rounded-control border-border-strong peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-fg peer-focus-visible:outline-focus flex h-11 min-w-12 items-center justify-center border-2 px-3 font-semibold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2">
                    {sizeLabel(code)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button
            className="mt-4 w-full"
            size="lg"
            onClick={() => void onSave()}
            disabled={save.state === "saving"}
            aria-disabled={!!saveBlocker}
            aria-describedby="studio-save-note"
          >
            {save.state === "saving" ? t.studio.saving : t.studio.addToCart}
          </Button>
          <p
            id="studio-save-note"
            role="status"
            className={cn(
              "mt-2 text-sm",
              save.state === "error"
                ? "text-danger font-semibold"
                : save.state === "saved"
                  ? "text-success font-semibold"
                  : "text-fg-muted",
            )}
          >
            {save.state === "idle" || save.state === "saving"
              ? (saveBlocker ?? t.studio.cartHint)
              : save.message}
          </p>
        </section>
      </aside>
    </div>
  );
}

function LayersPanel({
  layers,
  selectedId,
  studio,
  uploads,
}: {
  layers: LayerInfo[];
  selectedId: string | null;
  studio: ReturnType<typeof useFabricStudio>;
  uploads: Record<string, "uploading" | "failed">;
}) {
  return (
    <section aria-labelledby="layers-heading" className="p-5">
      <h2 id="layers-heading" className="text-xl">
        {t.studio.layers}
      </h2>
      {layers.length === 0 ? (
        <p className="text-fg-muted mt-2 text-sm">{t.studio.noLayers}</p>
      ) : (
        <ol className="mt-3 flex flex-col gap-2">
          {layers.map((l, i) => {
            const rating = layerDpiRating(l.dpi);
            return (
              <li
                key={l.layerId}
                className={cn(
                  "rounded-control border-border flex items-center gap-2 border p-2",
                  l.layerId === selectedId && "border-primary bg-primary-soft",
                )}
              >
                <button
                  type="button"
                  onClick={() => studio.select(l.layerId)}
                  aria-pressed={l.layerId === selectedId}
                  className="min-w-0 flex-1 truncate rounded text-left text-sm font-semibold"
                >
                  {l.kind === "text" ? `“${l.text ?? ""}”` : l.label}
                </button>
                {uploads[l.layerId] === "uploading" && <Badge tone="neutral">{t.studio.uploading}</Badge>}
                {uploads[l.layerId] === "failed" && <Badge tone="danger">{t.studio.uploadFailed}</Badge>}
                {!uploads[l.layerId] && l.kind !== "text" && l.dpi !== null && (
                  <Badge tone={rating === "good" ? "success" : rating === "warning" ? "warning" : "danger"}>
                    {t.studio.dpi(l.dpi)}
                  </Badge>
                )}
                <IconButton
                  label={t.studio.moveUp}
                  disabled={i === 0}
                  onClick={() => studio.move(l.layerId, "up")}
                >
                  ↑
                </IconButton>
                <IconButton
                  label={t.studio.moveDown}
                  disabled={i === layers.length - 1}
                  onClick={() => studio.move(l.layerId, "down")}
                >
                  ↓
                </IconButton>
                <IconButton label={t.studio.remove} onClick={() => studio.remove(l.layerId)}>
                  ✕
                </IconButton>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function IconButton({
  label,
  children,
  ...props
}: { label: string; children: React.ReactNode } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="rounded-control text-primary hover:bg-primary-soft inline-flex size-9 items-center justify-center disabled:opacity-30"
      {...props}
    >
      <span aria-hidden="true">{children}</span>
      <span className="sr-only">{label}</span>
    </button>
  );
}

function PropertiesPanel({
  layer,
  studio,
  fonts,
  garmentHex,
  presets,
}: {
  layer: LayerInfo | null;
  studio: ReturnType<typeof useFabricStudio>;
  fonts: StudioFont[];
  garmentHex: string;
  presets: PresetId[];
}) {
  const ids = { width: useId(), angle: useId(), text: useId(), font: useId() };
  const lowContrast = useMemo(
    () =>
      layer?.kind === "text" &&
      !layer.autoColour &&
      !!layer.fill &&
      contrastRatio(layer.fill, garmentHex) < 3,
    [layer, garmentHex],
  );
  return (
    <section aria-labelledby="props-heading" className="p-5">
      <h2 id="props-heading" className="text-xl">
        {t.studio.properties}
      </h2>
      {!layer ? (
        <p className="text-fg-muted mt-2 text-sm">{t.studio.nothingSelected}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <label htmlFor={ids.width} className="flex flex-col gap-1 text-sm font-semibold">
              {t.studio.width}
              <LiveNumberInput
                key={`w-${layer.layerId}`}
                id={ids.width}
                min={1}
                max={60}
                step={0.5}
                value={(Math.round(pxToCm(layer.widthPx) * 10) / 10).toString()}
                onValue={studio.setWidthCm}
              />
            </label>
            <label htmlFor={ids.angle} className="flex flex-col gap-1 text-sm font-semibold">
              {t.studio.rotation}
              <LiveNumberInput
                key={`a-${layer.layerId}`}
                id={ids.angle}
                min={-360}
                max={360}
                step={5}
                value={String(layer.angle)}
                onValue={studio.setAngle}
              />
            </label>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{t.studio.position}</legend>
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => (
                <Button key={p} size="sm" variant="secondary" onClick={() => studio.applyPreset(p)}>
                  {t.studio.presets[p]}
                </Button>
              ))}
            </div>
          </fieldset>

          {layer.kind === "text" && (
            <>
              <label htmlFor={ids.text} className="flex flex-col gap-1 text-sm font-semibold">
                {t.studio.text}
                <input
                  id={ids.text}
                  key={`t-${layer.layerId}`}
                  type="text"
                  maxLength={200}
                  defaultValue={layer.text}
                  onChange={(e) => studio.setText({ text: e.target.value })}
                  className="rounded-control border-border-strong bg-bg h-11 border px-3 font-normal"
                />
              </label>
              <label htmlFor={ids.font} className="flex flex-col gap-1 text-sm font-semibold">
                {t.studio.font}
                <Select
                  id={ids.font}
                  value={layer.fontId ?? fonts[0]?.id}
                  onChange={(e) => studio.setText({ fontId: e.target.value })}
                >
                  {fonts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </label>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">{t.studio.textColour}</legend>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={layer.autoColour ? "primary" : "secondary"}
                    aria-pressed={!!layer.autoColour}
                    onClick={() => studio.setText({ fill: "auto" })}
                  >
                    {t.studio.autoColour}
                  </Button>
                  {TEXT_SWATCHES.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      aria-pressed={!layer.autoColour && layer.fill?.toLowerCase() === c.hex}
                      onClick={() => studio.setText({ fill: c.hex })}
                      className="border-border-strong aria-pressed:ring-primary size-9 rounded-full border-2 aria-pressed:ring-2 aria-pressed:ring-offset-2"
                      style={{ backgroundColor: c.hex }}
                    >
                      <span className="sr-only">{c.name}</span>
                    </button>
                  ))}
                </div>
                {lowContrast && (
                  <p className="text-danger mt-2 text-sm font-semibold" role="status">
                    {t.studio.lowContrast}{" "}
                    <span className="font-normal">
                      ({mostReadable(garmentHex, ["#111111", "#ffffff"]) === "#111111" ? "Black" : "White"}{" "}
                      reads best.)
                    </span>
                  </p>
                )}
              </fieldset>
            </>
          )}

          {layer.kind !== "text" && (
            <p className="text-sm">
              <span className="font-semibold">{t.studio.quality}: </span>
              {layer.dpi === null
                ? t.studio.vector
                : `${t.studio.dpi(layer.dpi)} · ${t.studio[layerDpiRating(layer.dpi)]}`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

const TOOL_ICONS = {
  // Simple line icons, drawn in the current text colour.
  text: "M5 6V4h14v2M12 4v16M9 20h6",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01",
  designs: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
} as const;

/** A big tool button on the rail beside the workbench: an icon with its label under it. */
function ToolTile({
  icon,
  label,
  onClick,
}: {
  icon: keyof typeof TOOL_ICONS;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-card border-border bg-surface text-primary hover:border-primary hover:bg-primary-soft flex flex-col items-center gap-1.5 border px-2 py-3 text-xs font-semibold transition-colors"
    >
      <span
        className="bg-primary-soft flex size-9 items-center justify-center rounded-full"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={TOOL_ICONS[icon]} />
        </svg>
      </span>
      {label}
    </button>
  );
}

/**
 * Choose what to design, like the demo's product list: each product drawn in the chosen colour
 * (or its first colour when it doesn't come in that one). Native radios, so arrow keys work.
 */
function ProductPicker({
  products,
  current,
  colourCode,
  onPick,
}: {
  products: ProductChoice[];
  current: string;
  colourCode: string;
  onPick: (code: string) => void;
}) {
  return (
    // min-w-0: a fieldset is as wide as its content by default; the row scrolls instead.
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{t.studio.product}</legend>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
        {products.map((p) => {
          const hex = (p.colours.find((c) => c.code === colourCode) ?? p.colours[0])?.hex ?? "#ffffff";
          const icon = garmentSvg(garmentArt(p.code), p.sides[0], hex, { id: `pick${p.code}` });
          return (
            <label key={p.code} className="relative shrink-0 cursor-pointer">
              <input
                type="radio"
                name="studio-product"
                value={p.code}
                checked={p.code === current}
                onChange={() => onPick(p.code)}
                className="peer sr-only"
              />
              <span className="rounded-card border-border bg-surface text-primary peer-checked:border-primary peer-checked:bg-primary-soft peer-focus-visible:outline-focus hover:border-primary flex items-center gap-2 border py-1.5 pr-3 pl-1.5 text-sm font-semibold whitespace-nowrap transition-colors peer-checked:ring-1 peer-checked:ring-[var(--color-primary)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2">
                <span
                  aria-hidden="true"
                  className="bg-surface-muted size-10 shrink-0 overflow-hidden rounded-[0.5rem] [&>svg]:size-full"
                  // Our own drawing (see garmentSvg): only the checked colour varies.
                  dangerouslySetInnerHTML={{ __html: icon }}
                />
                {p.name}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * A number box that changes the layer as you type. While it has focus it shows exactly what was
 * typed (so "20" can be typed digit by digit); when it loses focus it shows the layer's real
 * value again (dragging a corner updates it too).
 */
function LiveNumberInput({
  id,
  value,
  onValue,
  min,
  max,
  step,
}: {
  id: string;
  value: string;
  onValue: (n: number) => void;
  min: number;
  max: number;
  step: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      id={id}
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? value}
      onFocus={() => setDraft(value)}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== "" && Number.isFinite(n)) onValue(n);
      }}
      className="rounded-control border-border-strong bg-bg h-11 border px-3 font-normal"
    />
  );
}
