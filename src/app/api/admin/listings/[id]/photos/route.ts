import { revalidateTag } from "next/cache";
import { apiError, readJson } from "@/lib/api";
import {
  ADMIN_PHOTO_SOURCE,
  MAX_PHOTO_BYTES,
  photoComplete,
  photoSourceKey,
  photoStart,
  type PhotoJob,
} from "@/lib/admin/new-design";
import { requireAdmin } from "@/lib/admin/session";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { getBoss, QUEUES } from "@/lib/jobs/queue";
import { getStorage } from "@/lib/storage";
import { HEADER_BYTES, sniffType } from "@/lib/uploads/image-info";

type Ctx = RouteContext<"/api/admin/listings/[id]/photos">;
const noStore = { "Cache-Control": "no-store" };

/** Step 1: a signed URL the admin's browser PUTs the photo to (straight to storage). */
export async function POST(request: Request, { params }: Ctx) {
  await requireAdmin();
  const { id } = await params;
  if (!(await db.listing.findUnique({ where: { id }, select: { id: true } }))) {
    return apiError(404, "NOT_FOUND", "Product not found.");
  }
  const input = await readJson(request, photoStart, 1_000);
  if ("error" in input) return input.error;
  const key = photoSourceKey(id, input.data.contentType);
  const { url, headers } = await getStorage().presignPut(key, input.data.contentType, 900);
  return Response.json({ key, url, headers }, { headers: noStore });
}

/** Step 2: check the file is the image it claims to be, then queue the resize job. */
export async function PUT(request: Request, { params }: Ctx) {
  const admin = await requireAdmin();
  const { id } = await params;
  const input = await readJson(request, photoComplete, 1_000);
  if ("error" in input) return input.error;
  const { key, colourId } = input.data;
  if (!key.startsWith(`photo-src/${id.toLowerCase()}/`)) return apiError(400, "BAD_KEY", "Wrong product.");
  if (colourId && !(await db.colour.findUnique({ where: { id: colourId }, select: { id: true } }))) {
    return apiError(400, "BAD_COLOUR", "Unknown colour.");
  }
  const storage = getStorage();
  const head = await storage.head(key);
  if (!head) return apiError(400, "NOT_UPLOADED", "The file didn't arrive. Please try again.");
  const reject = async (code: string, message: string) => {
    await storage.delete(key).catch(() => undefined);
    return apiError(400, code, message);
  };
  if (head.size > MAX_PHOTO_BYTES) return reject("TOO_LARGE", "Photos can be at most 15 MB.");
  const type = sniffType(await storage.readStart(key, HEADER_BYTES));
  const expected = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" }[key.split(".").pop() ?? ""];
  if (!type || type !== expected) return reject("BAD_TYPE", "That file isn't a PNG, JPG or WebP photo.");
  const job: PhotoJob = { listingId: id, sourceKey: key, colourId: colourId || null, actorId: admin.id };
  await (await getBoss()).send(QUEUES.photo, job, { singletonKey: key });
  return Response.json({ ok: true }, { headers: noStore });
}

/** Step 3: the browser asks until the photo is ready, then the shop shows it at once. */
export async function GET(request: Request, { params }: Ctx) {
  await requireAdmin();
  const { id } = await params;
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!photoComplete.shape.key.safeParse(key).success) return apiError(400, "BAD_KEY", "Wrong photo.");
  const done = await db.listingImage.findFirst({
    where: { listingId: id, sourceUrl: ADMIN_PHOTO_SOURCE + key },
    select: { id: true },
  });
  if (done) revalidateTag(CATALOGUE_TAG, { expire: 0 });
  return Response.json({ ready: Boolean(done) }, { headers: noStore });
}
