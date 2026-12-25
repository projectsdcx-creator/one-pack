import { describe, expect, it } from "vitest";
import { appUrl } from "../app-url";

describe("appUrl", () => {
  it("prefers APP_URL, then the runtime NEXT_PUBLIC_SITE_URL, without a trailing slash", () => {
    expect(
      appUrl({
        APP_URL: "https://140-86-194-85.sslip.io/",
        NEXT_PUBLIC_SITE_URL: "https://staging.onepac.shop",
      }),
    ).toBe("https://140-86-194-85.sslip.io");
    expect(appUrl({ NEXT_PUBLIC_SITE_URL: "https://staging.onepac.shop/" })).toBe(
      "https://staging.onepac.shop",
    );
    expect(appUrl({ APP_URL: "", NEXT_PUBLIC_SITE_URL: "https://onepac.shop" })).toBe("https://onepac.shop");
  });

  it("falls back to the build-time value or localhost", () => {
    expect(appUrl({})).toBe(
      (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
    );
  });
});
