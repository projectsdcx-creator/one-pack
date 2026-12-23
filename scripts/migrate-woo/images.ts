/**
 * Step 3: copy product images to R2 and make WebP sizes, once.
 * sharp runs here (and in the upload job), never per request (CLAUDE.md section 2).
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { writeWebpSizes } from "../../src/lib/catalogue/webp";

/** WebP widths stored per image: <r2Key>/<width>.webp */
export { IMAGE_WIDTHS } from "../../src/lib/catalogue/webp";
const MAX_SOURCE_BYTES = 30 * 1024 * 1024;

export interface ObjectStore {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Reads an object back, or null if it doesn't exist. Lets re-runs reuse finished images. */
  get?(key: string): Promise<Buffer | null>;
}

/** Written after all WebP sizes: the image's size, so a later run can skip the download. */
const metaKey = (key: string) => `${key}/meta.json`;

async function storedImage(store: ObjectStore, key: string): Promise<StoredImage | null> {
  const raw = await store.get?.(metaKey(key));
  if (!raw) return null;
  try {
    const meta = JSON.parse(raw.toString("utf8")) as { width?: unknown; height?: unknown };
    if (typeof meta.width === "number" && typeof meta.height === "number")
      return { r2Key: key, width: meta.width, height: meta.height };
  } catch {
    // A damaged marker: fall through and copy the image again.
  }
  return null;
}

export interface StoredImage {
  r2Key: string;
  width: number;
  height: number;
}

/** Stable key per source URL, so re-runs find the same objects. */
export function imageKey(sourceUrl: string): string {
  return `catalogue/${createHash("sha256").update(sourceUrl).digest("hex").slice(0, 24)}`;
}

export async function copyImage(
  sourceUrl: string,
  store: ObjectStore,
  fetchImpl: typeof fetch = fetch,
): Promise<StoredImage> {
  const key = imageKey(sourceUrl);
  // Already in the bucket from an earlier run (for example a pre-launch import): reuse it.
  const existing = await storedImage(store, key);
  if (existing) return existing;
  const res = await fetchImpl(sourceUrl);
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${sourceUrl}`);
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_SOURCE_BYTES) throw new Error(`Image too large (${declared} bytes): ${sourceUrl}`);
  const input = Buffer.from(await res.arrayBuffer());

  const { width, height } = await writeWebpSizes(input, key, store);
  await store.put(
    metaKey(key),
    Buffer.from(JSON.stringify({ width, height, sourceUrl })),
    "application/json",
  );
  return { r2Key: key, width, height };
}

/** Cloudflare R2 through its S3 API. */
export class R2Store implements ObjectStore {
  private readonly client: S3Client;

  constructor(
    accountId: string,
    accessKeyId: string,
    secretAccessKey: string,
    private readonly bucket: string,
  ) {
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        // Keys are content-addressed by source URL, so they never change: cache for a year.
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return res.Body ? Buffer.from(await res.Body.transformToByteArray()) : null;
    } catch (err) {
      const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
      if (e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404) return null;
      throw err;
    }
  }
}

/**
 * Development only: the folder the app's local storage driver serves (LOCAL_STORAGE_DIR),
 * so catalogue images show without an R2 bucket.
 */
export class LocalFolderStore implements ObjectStore {
  private readonly root: string;
  constructor(root: string) {
    this.root = path.resolve(root);
  }
  async put(key: string, body: Buffer) {
    const file = path.resolve(this.root, key);
    if (!file.startsWith(this.root + path.sep)) throw new Error(`Bad storage key: ${key}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
  }
  async get(key: string): Promise<Buffer | null> {
    const file = path.resolve(this.root, key);
    if (!file.startsWith(this.root + path.sep)) throw new Error(`Bad storage key: ${key}`);
    try {
      return await readFile(file);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }
}

/** In-memory store for tests and dry runs. */
export class MemoryStore implements ObjectStore {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  async put(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType });
  }
  async get(key: string) {
    return this.objects.get(key)?.body ?? null;
  }
}
