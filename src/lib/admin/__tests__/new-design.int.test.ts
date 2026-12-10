/**
 * Adding designs and product photos in the admin, against a real database
 * (TEST_DATABASE_URL, migrated + seeded).
 */
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { listingTexts, slugify } from "@/lib/catalogue/description";
import {
  ADMIN_PHOTO_SOURCE,
  addListing,
  createDesign,
  deletePhoto,
  handlePhotoJob,
  photoSourceKey,
} from "../new-design";

const url = process.env.TEST_DATABASE_URL;

describe("listing texts", () => {
  it("makes slugs and texts like the import does", () => {
    expect(slugify("Zürich Skyline & Lake")).toBe("zurich-skyline-and-lake");
    expect(listingTexts({ name: "Cap", descriptionTemplate: null }, "Lion")).toEqual({
      description: "Lion printed on a cap. Printed on demand in Zürich.",
      seoTitle: "Lion Cap",
      seoDescription: "Lion printed on a cap. Printed on demand in Zürich.",
    });
    expect(
      listingTexts({ name: "T-Shirt", descriptionTemplate: "{{design}} tee." }, "Lion").description,
    ).toBe("Lion tee.");
  });
});

describe.skipIf(!url)("new designs and photos (database)", () => {
  let db: PrismaClient;
  let actorId = "";
  const tag = randomBytes(4).toString("hex");
  const files = new Map<string, Uint8Array>();
  const storage = {
    get: async (k: string) => files.get(k) ?? Promise.reject(new Error(`missing ${k}`)),
    put: async (k: string, b: Uint8Array) => void files.set(k, b),
    delete: async (k: string) => void files.delete(k),
    publicUrl: (k: string) => `https://cdn.test/${k}`,
  };
  const writeSizes = async (_input: Buffer, key: string) => {
    for (const w of [400, 800, 1200]) files.set(`${key}/${w}.webp`, new Uint8Array([w]));
    return { width: 1600, height: 2000 };
  };

  beforeAll(async () => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
    actorId = (
      await db.adminUser.upsert({
        where: { email: "owner.newdesign@onepac.test" },
        update: { active: true },
        create: { email: "owner.newdesign@onepac.test", name: "Owner", role: "OWNER", totpEnabled: true },
      })
    ).id;
  });

  afterAll(async () => {
    await db.design.deleteMany({ where: { title: { contains: tag } } });
    await db?.$disconnect();
  });

  it("creates a design off sale with the next number and a listing per garment", async () => {
    const [tee, cap] = await db.garment.findMany({ orderBy: { sortOrder: "asc" }, take: 2 });
    const max = (await db.design.aggregate({ _max: { number: true } }))._max.number ?? 0;
    const title = `Night Owl ${tag}`;
    const id = await createDesign(
      db,
      { title: ` ${title} `, themeId: null, tags: ["Owl", " night ", "owl"], garmentIds: [tee.id, cap.id] },
      actorId,
    );
    const d = await db.design.findUniqueOrThrow({ where: { id }, include: { listings: true } });
    expect(d).toMatchObject({
      title,
      slug: slugify(title),
      number: max + 1,
      active: false,
      tags: ["owl", "night"],
    });
    expect(d.listings).toHaveLength(2);
    expect(d.listings.find((l) => l.garmentId === cap.id)).toMatchObject({
      active: true,
      seoTitle: `${title} ${cap.name}`,
      legacyWooId: null,
    });
    expect(await db.auditLog.count({ where: { entityId: id, action: "design.created" } })).toBe(1);

    // Same title again: a free slug, the next number.
    const second = await createDesign(db, { title, themeId: null, tags: [], garmentIds: [tee.id] }, actorId);
    expect(await db.design.findUniqueOrThrow({ where: { id: second } })).toMatchObject({
      slug: `${slugify(title)}-2`,
      number: max + 2,
    });

    await expect(
      createDesign(db, { title, themeId: null, tags: [], garmentIds: [] }, actorId),
    ).rejects.toMatchObject({
      code: "NO_GARMENT",
    });

    const third = (await db.garment.findMany({ orderBy: { sortOrder: "asc" }, skip: 2, take: 1 }))[0];
    await addListing(db, second, third.id, actorId);
    await expect(addListing(db, second, third.id, actorId)).rejects.toMatchObject({ code: "EXISTS" });
    expect(await db.listing.count({ where: { designId: second } })).toBe(2);
  });

  it("adds uploaded photos once, sets the preview, and deletes only uploaded photos", async () => {
    const tee = await db.garment.findFirstOrThrow({ orderBy: { sortOrder: "asc" } });
    const id = await createDesign(
      db,
      { title: `Photo Test ${tag}`, themeId: null, tags: [], garmentIds: [tee.id] },
      actorId,
    );
    const listing = await db.listing.findFirstOrThrow({ where: { designId: id } });
    const sourceKey = photoSourceKey(listing.id, "image/jpeg");
    files.set(sourceKey, new Uint8Array([1, 2, 3]));
    const job = { listingId: listing.id, sourceKey, colourId: null, actorId };

    await handlePhotoJob(db, { storage, writeSizes }, job);
    await handlePhotoJob(db, { storage, writeSizes }, job); // a retry adds nothing
    const imgs = await db.listingImage.findMany({ where: { listingId: listing.id } });
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toMatchObject({ sourceUrl: ADMIN_PHOTO_SOURCE + sourceKey, width: 1600, height: 2000 });
    expect(files.has(sourceKey)).toBe(false);
    expect(files.has(`${imgs[0].r2Key}/1200.webp`)).toBe(true);
    expect((await db.design.findUniqueOrThrow({ where: { id } })).previewUrl).toBe(
      `https://cdn.test/${imgs[0].r2Key}/800.webp`,
    );

    const imported = await db.listingImage.create({
      data: { listingId: listing.id, sourceUrl: "https://onepac.shop/old.jpg", alt: "old", sortOrder: 5 },
    });
    await expect(deletePhoto(db, storage, imported.id, actorId)).rejects.toMatchObject({ code: "IMPORTED" });

    await deletePhoto(db, storage, imgs[0].id, actorId);
    expect(await db.listingImage.count({ where: { id: imgs[0].id } })).toBe(0);
    expect(files.has(`${imgs[0].r2Key}/800.webp`)).toBe(false);
    expect((await db.design.findUniqueOrThrow({ where: { id } })).previewUrl).toBeNull();
  });
});
