-- Studio for every product, plus a tote bag (docs/decisions.md, 2026-12-27). Data only.
-- Deploys run migrations but not the seed, so existing databases get the change here; the
-- seed (prisma/seed.ts) says the same for new ones. Safe on an empty database too.

UPDATE "Garment" SET "studioEnabled" = true, "updatedAt" = now()
WHERE "code" IN ('TSHIRT', 'HOODIEF', 'HOODIEB', 'SWEAT', 'SLEEVELESS', 'CAP');

-- "ONE" is shown as "One size" (src/lib/sizes.ts).
INSERT INTO "Size" ("id", "code", "sortOrder", "active")
VALUES ('size_one', 'ONE', 4, true)
ON CONFLICT ("code") DO NOTHING;

-- TODO(onepac): price, colours and print area of the bag.
INSERT INTO "Garment" ("id", "code", "slug", "name", "basePriceRappen", "studioEnabled", "active", "sortOrder", "descriptionTemplate", "createdAt", "updatedAt")
VALUES ('garment_bag', 'BAG', 'tote-bag', 'Tote bag', 2999, true, true, 6,
        '{{design}} printed on a soft, durable tote bag. Printed on demand in Zürich with DTG / DTF.', now(), now())
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "GarmentPrintArea" ("id", "garmentId", "side", "widthMm", "heightMm")
SELECT 'gpa_bag_' || lower(s.side::text), g."id", s.side, 300, 300
FROM "Garment" g, (VALUES ('FRONT'::"PrintSide"), ('BACK'::"PrintSide")) AS s(side)
WHERE g."code" = 'BAG'
ON CONFLICT ("garmentId", "side") DO NOTHING;

-- One size, every colour.
INSERT INTO "GarmentVariant" ("id", "garmentId", "colourId", "sizeId")
SELECT 'gv_bag_' || lower(c."code"), g."id", c."id", sz."id"
FROM "Garment" g, "Colour" c, "Size" sz
WHERE g."code" = 'BAG' AND sz."code" = 'ONE'
ON CONFLICT ("garmentId", "colourId", "sizeId") DO NOTHING;
