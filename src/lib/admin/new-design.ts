/**
 * Adding designs and product photos from the admin, so new products need no developer.
 * New designs get the next design number (part of the SKU) and one listing per chosen
 * garment, with the garment's description template. They start off sale until staff
 * have added photos and artwork and tick "On sale".
 *
 * Re-running the WooCommerce import leaves these alone: it only updates designs and
 * images that came from the old shop (matched by slug and source URL).
 */
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { listingTexts, slugify } from "@/lib/catalogue/description";
import { audit } from "./accounts";
import { CatalogueError } from "./catalogue";

type Db = PrismaClient;

export interface NewDesignInput {
  title: string;
  themeId: string | null;
  tags: string[];
  garmentIds: string[];
}

/** A slug that no other design uses: "afro-pride", then "afro-pride-2", … */
async function freeSlug(db: Pick<Db, "design">, title: string): Promise<string> {
  const base = slugify(title).slice(0, 80).replace(/-+$/, "") || "design";
  const taken = new Set(
    (
      await db.design.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      })
    ).map((d) => d.slug),
  );
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

export async function createDesign(db: Db, input: NewDesignInput, actorId: string): Promise<string> {
  const title = input.title.trim().replace(/\s+/g, " ");
  if (!title) throw new CatalogueError("NO_TITLE", "Enter a title.");
  const garmentIds = [...new Set(input.garmentIds)];
  if (garmentIds.length === 0) throw new CatalogueError("NO_GARMENT", "Choose at least one garment.");
  const garments = await db.garment.findMany({
    where: { id: { in: garmentIds } },
    select: { id: true, name: true, descriptionTemplate: true },
  });
  if (garments.length !== garmentIds.length) throw new CatalogueError("BAD_GARMENT", "Unknown garment.");
  if (input.themeId && !(await db.theme.findUnique({ where: { id: input.themeId }, select: { id: true } }))) {
    throw new CatalogueError("BAD_THEME", "Unknown theme.");
  }
  const tags = [...new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 30);

  // The number and slug are unique: if two people add a design at the same moment, try again.
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const max = (await tx.design.aggregate({ _max: { number: true } }))._max.number ?? 0;
        const slug = await freeSlug(tx, title);
        const design = await tx.design.create({
          data: {
            number: max + 1,
            title,
            slug,
            themeId: input.themeId,
            tags,
            active: false,
            listings: { create: garments.map((g) => ({ garmentId: g.id, ...listingTexts(g, title) })) },
          },
          select: { id: true, number: true, slug: true },
        });
        await audit(tx, actorId, "design.created", "Design", design.id, {
          number: design.number,
          slug: design.slug,
          garments: garments.map((g) => g.name),
        });
        return design.id;
      });
    } catch (err) {
      const unique = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!unique || attempt >= 2) throw err;
    }
  }
}

/** Offer an existing design on another garment. */
export async function addListing(db: Db, designId: string, garmentId: string, actorId: string) {
  const [design, garment] = await Promise.all([
    db.design.findUnique({ where: { id: designId }, select: { id: true, title: true } }),
    db.garment.findUnique({
      where: { id: garmentId },
      select: { id: true, name: true, descriptionTemplate: true },
    }),
  ]);
  if (!design || !garment) throw new CatalogueError("NOT_FOUND", "Design or garment not found.");
  const exists = await db.listing.findUnique({
    where: { designId_garmentId: { designId, garmentId } },
    select: { id: true },
  });
  if (exists) throw new CatalogueError("EXISTS", `This design is already on the ${garment.name}.`);
  await db.$transaction(async (tx) => {
    const l = await tx.listing.create({
      data: { designId, garmentId, ...listingTexts(garment, design.title) },
      select: { id: true },
    });
    await audit(tx, actorId, "listing.created", "Listing", l.id, { designId, garment: garment.name });
  });
}

// ── Product photos ───────────────────────────────────────────────────────────

/** Photos staff upload: the browser sends them to storage, a background job makes the WebP sizes. */
export const PHOTO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
/** Admin photos are marked by this source, so the import never mistakes them for old-shop images. */
export const ADMIN_PHOTO_SOURCE = "admin-upload:";

export const photoStart = z.object({
  contentType: z.enum(
    Object.keys(PHOTO_TYPES) as [keyof typeof PHOTO_TYPES, ...(keyof typeof PHOTO_TYPES)[]],
  ),
  size: z.number().int().min(1).max(MAX_PHOTO_BYTES, "Photos can be at most 15 MB."),
});

export const photoComplete = z.object({
  key: z.string().regex(/^photo-src\/[a-z0-9]+\/[0-9a-f]{16}\.(png|jpg|webp)$/),
  colourId: z.string().max(40).optional(),
});

export function photoSourceKey(listingId: string, type: keyof typeof PHOTO_TYPES): string {
  return `photo-src/${listingId.toLowerCase()}/${randomBytes(8).toString("hex")}.${PHOTO_TYPES[type]}`;
}

export const photoJob = z.object({
  listingId: z.string().min(1).max(40),
  sourceKey: photoComplete.shape.key,
  colourId: z.string().max(40).nullable(),
  actorId: z.string().min(1).max(40),
});
export type PhotoJob = z.infer<typeof photoJob>;

export interface PhotoDeps {
  storage: {
    get(key: string): Promise<Uint8Array>;
    put(key: string, body: Uint8Array, contentType: string): Promise<void>;
    delete(key: string): Promise<void>;
    publicUrl(key: string): string;
  };
  writeSizes(input: Buffer, key: string): Promise<{ width: number; height: number }>;
}

/** Background job: make the WebP sizes, then add the photo to the listing. Safe to retry. */
export async function handlePhotoJob(db: Db, deps: PhotoDeps, job: PhotoJob): Promise<void> {
  const sourceUrl = ADMIN_PHOTO_SOURCE + job.sourceKey;
  const listing = await db.listing.findUnique({
    where: { id: job.listingId },
    select: {
      id: true,
      design: { select: { id: true, title: true, previewUrl: true } },
      garment: { select: { name: true } },
      images: { where: { sourceUrl }, select: { id: true } },
    },
  });
  if (!listing || listing.images.length) return; // deleted meanwhile, or already done
  const input = Buffer.from(await deps.storage.get(job.sourceKey));
  const r2Key = `catalogue/a${job.sourceKey.split("/").pop()!.split(".")[0]}`;
  const { width, height } = await deps.writeSizes(input, r2Key);
  const last = await db.listingImage.aggregate({
    where: { listingId: listing.id },
    _max: { sortOrder: true },
  });
  await db.$transaction(async (tx) => {
    const img = await tx.listingImage.create({
      data: {
        listingId: listing.id,
        colourId: job.colourId,
        sourceUrl,
        r2Key,
        width,
        height,
        alt: `${listing.design.title} ${listing.garment.name}`,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
      select: { id: true },
    });
    if (!listing.design.previewUrl) {
      await tx.design.update({
        where: { id: listing.design.id },
        data: { previewUrl: deps.storage.publicUrl(`${r2Key}/800.webp`) },
      });
    }
    await audit(tx, job.actorId, "listing.photo_added", "ListingImage", img.id, { listingId: listing.id });
  });
  await deps.storage.delete(job.sourceKey).catch(() => undefined);
}

/** Remove a photo staff uploaded. Photos from the old shop would come back on an import re-run, so they stay. */
export async function deletePhoto(
  db: Db,
  storage: { delete(key: string): Promise<void>; publicUrl(key: string): string },
  imageId: string,
  actorId: string,
): Promise<void> {
  const img = await db.listingImage.findUnique({
    where: { id: imageId },
    select: {
      id: true,
      sourceUrl: true,
      r2Key: true,
      listingId: true,
      listing: { select: { design: { select: { id: true, previewUrl: true } } } },
    },
  });
  if (!img) return;
  if (!img.sourceUrl.startsWith(ADMIN_PHOTO_SOURCE)) {
    throw new CatalogueError("IMPORTED", "Photos from the old shop can't be deleted here.");
  }
  const design = img.listing.design;
  const wasPreview = img.r2Key !== null && design.previewUrl === storage.publicUrl(`${img.r2Key}/800.webp`);
  await db.$transaction(async (tx) => {
    await tx.listingImage.delete({ where: { id: img.id } });
    if (wasPreview) {
      const next = await tx.listingImage.findFirst({
        where: { listing: { designId: design.id }, r2Key: { not: null } },
        orderBy: [{ sortOrder: "asc" }],
        select: { r2Key: true },
      });
      await tx.design.update({
        where: { id: design.id },
        data: { previewUrl: next ? storage.publicUrl(`${next.r2Key}/800.webp`) : null },
      });
    }
    await audit(tx, actorId, "listing.photo_deleted", "ListingImage", img.id, { listingId: img.listingId });
  });
  if (img.r2Key) {
    const others = await db.listingImage.count({ where: { r2Key: img.r2Key } });
    if (others === 0) {
      for (const w of [400, 800, 1200]) await storage.delete(`${img.r2Key}/${w}.webp`).catch(() => undefined);
    }
  }
}
