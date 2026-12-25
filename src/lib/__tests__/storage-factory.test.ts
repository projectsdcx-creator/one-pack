import { afterEach, describe, expect, it, vi } from "vitest";

const R2_VARS = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"];

async function freshStorageModule() {
  vi.resetModules(); // getStorage() caches its instance per module
  return import("@/lib/storage");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("tryGetStorage", () => {
  it("returns null in production when R2 isn't configured (routes answer 503)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STORAGE_DRIVER", "");
    for (const v of R2_VARS) vi.stubEnv(v, "");
    vi.stubEnv("R2_ACCOUNT_ID", "account-only"); // partly configured still counts as missing
    const { tryGetStorage, getStorage, StorageUnavailableError } = await freshStorageModule();
    expect(tryGetStorage()).toBeNull();
    expect(() => getStorage()).toThrow(StorageUnavailableError);
  });

  it("returns the R2 driver when every R2 variable is set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("R2_ACCOUNT_ID", "acc");
    vi.stubEnv("R2_ACCESS_KEY_ID", "key");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "secret");
    vi.stubEnv("R2_BUCKET", "bucket");
    vi.stubEnv("R2_PUBLIC_URL", "https://files.example.com");
    const { tryGetStorage } = await freshStorageModule();
    expect(tryGetStorage()?.publicUrl("a/b.png")).toBe("https://files.example.com/a/b.png");
  });
});
