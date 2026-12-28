import { expect, test } from "@playwright/test";
import sharp from "sharp";

// Runs against the seeded catalogue: T-shirt CHF 49.99, second side CHF 12.00.

test.beforeEach(async ({ page }) => {
  await page.goto("/studio");
  await expect(page.locator("canvas[data-side=FRONT]")).toBeAttached();
});

test("adds and edits a text layer", async ({ page }) => {
  await page.getByRole("button", { name: "Add text" }).click();
  const layers = page
    .getByRole("region", { name: "Layers" })
    .or(page.locator("section[aria-labelledby=layers-heading]"));
  await expect(layers.getByRole("button", { name: /Your text/ })).toBeVisible();

  const textInput = page.getByLabel("Text", { exact: true });
  await textInput.fill("Zürich 8005");
  await expect(layers.getByRole("button", { name: /Zürich 8005/ })).toBeVisible();

  await page.getByLabel("Font").selectOption({ label: "Bebas Neue" });
  await expect(page.getByLabel("Font")).toHaveValue("bebas-neue");
  await expect(page.getByRole("button", { name: "Auto (best contrast)" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("long text shrinks to stay inside the print area", async ({ page }) => {
  await page.getByRole("button", { name: "Add text" }).click();
  await page.getByLabel("Text", { exact: true }).fill("Wear your story, every single day");
  // The 30 cm wide area: text is kept to 90 % of it (27 cm).
  await expect(page.getByLabel("Width (cm)")).toHaveValue("27");
  await page.getByLabel("Font").selectOption({ label: "Permanent Marker" });
  // A wider font is shrunk again (the field updates once the font is applied).
  await expect(async () => {
    expect(Number(await page.getByLabel("Width (cm)").inputValue())).toBeLessThanOrEqual(27);
  }).toPass();
});

test("printing on both sides adds the second-side surcharge", async ({ page }) => {
  const price = page.locator("section[aria-labelledby=price-heading]");
  await page.getByRole("button", { name: "Add text" }).click();
  await expect(price).toContainText("CHF 49.99");
  await expect(price).not.toContainText("Second print side");

  await page.getByRole("tab", { name: /Back/ }).click();
  await expect(page.locator("canvas[data-side=BACK]")).toBeVisible();
  await page.getByRole("button", { name: "Add text" }).click();
  await expect(price).toContainText("Second print side");
  await expect(price).toContainText("CHF 61.99");
});

test("uploaded images show their DPI and ask for consent when blurry", async ({ page }) => {
  const png = await sharp({ create: { width: 600, height: 600, channels: 4, background: "#d06a34" } })
    .png()
    .toBuffer();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });

  const layers = page.locator("section[aria-labelledby=layers-heading]");
  await expect(layers.getByRole("button", { name: "logo.png" })).toBeVisible();
  // Placed as large as it stays sharp: ≥ 250 DPI.
  await expect(layers.getByText(/\d+ DPI/)).toHaveText(/^(2[5-9]\d|[3-9]\d\d) DPI$/);

  await expect(layers.getByText("Uploading…")).toBeHidden();
  // Typed digit by digit, as a customer does (each key resizes the layer; "25" must stay 25).
  const width = page.getByLabel("Width (cm)");
  await width.fill("");
  await width.pressSequentially("25");
  await expect(width).toHaveValue("25");
  await expect(layers.getByText("60 DPI")).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Too low for a sharp print");
  await expect(page.getByLabel("I accept a blurry print for low-resolution images.")).toBeVisible();
});

test("rejects files that are not images", async ({ page }) => {
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("PNG, JPG, WEBP or SVG");
});

test("layers can be reordered and removed with the keyboard", async ({ page }) => {
  await page.getByRole("button", { name: "Add text" }).click();
  await page.getByLabel("Text", { exact: true }).fill("First");
  await page.getByRole("button", { name: "Add text" }).click();
  await page.getByLabel("Text", { exact: true }).fill("Second");

  const layers = page.locator("section[aria-labelledby=layers-heading] li");
  await expect(layers).toHaveCount(2);
  await expect(layers.first()).toContainText("Second"); // newest on top
  await layers.first().getByRole("button", { name: "Move down" }).click();
  await expect(layers.first()).toContainText("First");

  // Select a layer, focus the editor and press Delete.
  await layers.first().getByRole("button", { name: /First/ }).click();
  await page
    .getByRole("tabpanel", { name: /Front print area/ })
    .getByRole("application")
    .focus();
  await page.keyboard.press("Delete");
  await expect(layers).toHaveCount(1);
  await expect(layers.first()).toContainText("Second");
});

test("changing the shirt colour keeps auto-coloured text readable", async ({ page }) => {
  await page.getByRole("button", { name: "Add text" }).click();
  const colours = page.getByRole("group", { name: /^Colour/ });
  await colours.getByText("White").click({ force: true });
  await expect(colours).toHaveAccessibleName(/White/);
  await page.getByRole("button", { name: "Black", exact: true }).first().click();
  // Choosing black text on a black shirt warns about contrast.
  await colours.getByText("Black").click({ force: true });
  await expect(page.getByText("This text colour is hard to read on the product.")).toBeVisible();
});

test("adds a design to the cart after the upload finishes, asking for consent when blurry", async ({
  page,
}) => {
  const png = await sharp({ create: { width: 600, height: 600, channels: 4, background: "#1f3d2b" } })
    .png()
    .toBuffer();
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "badge.png", mimeType: "image/png", buffer: png });
  const layers = page.locator("section[aria-labelledby=layers-heading]");
  await expect(layers.getByText(/\d+ DPI/)).toBeVisible(); // upload verified by the server
  await page.getByRole("button", { name: "Add text" }).click();
  await page.getByRole("group", { name: "Size" }).getByText("L", { exact: true }).click();

  const note = page.locator("#studio-save-note");
  await page.getByLabel("Width (cm)").fill("20"); // the text layer is selected: widen it
  await layers.getByRole("button", { name: "badge.png" }).click();
  await page.getByLabel("Width (cm)").fill("25"); // now the image is blurry
  // Saving is blocked (aria-disabled) and the note under the button says why.
  await expect(page.getByRole("button", { name: "Add to cart" })).toHaveAttribute("aria-disabled", "true");
  await expect(note).toHaveText("Please accept the blurry print first, or make the image smaller.");

  await page.getByLabel("I accept a blurry print for low-resolution images.").check();
  await page.getByRole("button", { name: "Add to cart" }).click();

  // The saved design lands in the cart, priced by the server.
  await expect(page).toHaveURL("/cart");
  const line = page
    .getByRole("list", { name: "Items in your cart" })
    .getByRole("listitem")
    .filter({ hasText: "Your design" });
  await expect(line).toContainText("T-Shirt · Black · L");
  await expect(line).toContainText("Low-resolution image accepted");
  await expect(line).toContainText("CHF 49.99");
  // The cart picture is the whole shirt in its colour with the print on it, not just the print area.
  const src = await line.locator("img").first().getAttribute("src");
  const picture = await sharp(await (await page.request.get(src!)).body()).metadata();
  expect([picture.format, picture.width, picture.height]).toEqual(["png", 600, 600]);
});

test("an image that fails to decode is refused in the browser", async ({ page }) => {
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not really a png") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("couldn't read that image");
});

test.describe("upload API checks the real file", () => {
  async function upload(
    request: import("@playwright/test").APIRequestContext,
    contentType: string,
    body: Buffer,
  ) {
    const created = await request.post("/api/uploads", {
      data: { filename: "x", contentType, size: body.length },
    });
    expect(created.status()).toBe(201);
    const { uploadId, url, headers } = await created.json();
    expect((await request.put(url, { headers, data: body })).ok()).toBe(true);
    return request.post(`/api/uploads/${uploadId}/complete`);
  }

  test("accepts a real PNG and reports its size", async ({ request }) => {
    const png = await sharp({ create: { width: 321, height: 123, channels: 3, background: "#fff" } })
      .png()
      .toBuffer();
    const res = await upload(request, "image/png", png);
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ widthPx: 321, heightPx: 123, type: "image/png" });
  });

  test("rejects a file whose bytes don't match its type", async ({ request }) => {
    const res = await upload(request, "image/png", Buffer.from("<html>nope</html>"));
    expect(res.status()).toBe(422);
    expect((await res.json()).error.code).toBe("WRONG_TYPE");
  });

  test("rejects an SVG with a script", async ({ request }) => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    );
    const res = await upload(request, "image/svg+xml", svg);
    expect((await res.json()).error.code).toBe("UNSAFE_SVG");
  });

  test("refuses unsupported types and uploads with a forged link", async ({ request }) => {
    const gif = await request.post("/api/uploads", {
      data: { filename: "a.gif", contentType: "image/gif", size: 10 },
    });
    expect(gif.status()).toBe(400);
    const forged = await request.put(
      "/api/storage/local/uploads/2026/12/evil.png?expires=9999999999&signature=00",
      {
        data: Buffer.from("x"),
      },
    );
    expect(forged.status()).toBe(403);
  });
});

test("the editor sits on a flat shirt that takes the chosen colour", async ({ page }) => {
  // The drawing's first visible path (outside <defs>) is the shirt body, in the garment colour.
  const shirtFill = (side: "Front" | "Back") =>
    page
      .getByRole("tabpanel", { name: new RegExp(side) })
      .getByTestId("studio-shirt")
      .locator("svg > path")
      .first()
      .getAttribute("fill");
  const front = page.getByRole("tabpanel", { name: /Front/ });
  await expect(front.getByTestId("studio-shirt")).toBeVisible();
  await expect(front.locator("canvas[data-side=FRONT]").first()).toBeVisible();
  const before = await shirtFill("Front");

  await page
    .getByRole("group", { name: /^Colour/ })
    .getByText("Red")
    .click({ force: true });
  await expect.poll(() => shirtFill("Front")).not.toBe(before);
  const red = (await shirtFill("Front")) ?? "#000000";
  const [r, g, b] = red.match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16));
  expect(r > g + 60 && r > b + 60).toBe(true);

  // The back is a shirt seen from behind, with its own editor, in the same colour.
  await page.getByRole("tab", { name: /Back/ }).click();
  const back = page.getByRole("tabpanel", { name: /Back/ });
  await expect(back.locator("canvas[data-side=BACK]").first()).toBeVisible();
  expect(await shirtFill("Back")).toBe(red);
  // No 3D preview any more.
  await expect(page.getByTestId("studio-3d")).toHaveCount(0);
});

test("every product can be designed: the cap has only a front, the bag comes in one size", async ({
  page,
}) => {
  await page.getByRole("radio", { name: "Cap" }).click({ force: true });
  await expect(page).toHaveURL(/product=cap/);
  await expect(page.getByRole("tab", { name: /Front/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Back/ })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Cap" })).toBeChecked();

  // With a design on it, switching product asks first. (New text fits the 10 cm print area.)
  await page.getByRole("button", { name: "Add text" }).click();
  expect(Number(await page.getByLabel("Width (cm)").inputValue())).toBeLessThanOrEqual(9);
  await page.getByRole("radio", { name: "Tote bag" }).click({ force: true });
  const ask = page.getByRole("alert").filter({ hasText: "Start a new design on the Tote bag?" });
  await expect(ask).toBeVisible();
  await page.getByRole("button", { name: "Keep my design" }).click();
  await expect(ask).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Cap" })).toBeChecked();

  await page.getByRole("radio", { name: "Tote bag" }).click({ force: true });
  await page.getByRole("button", { name: "Start new design" }).click();
  await expect(page).toHaveURL(/product=tote-bag/);
  await expect(page.getByRole("radio", { name: "One size" })).toBeChecked();
  await expect(page.getByRole("region", { name: "Layers" })).toContainText("Nothing here yet");
});

test("on phones, a live thumbnail shows the design while the controls are in view", async ({
  page,
}, info) => {
  const mini = page.getByTestId("studio-mini-preview");
  await page.getByRole("button", { name: "Add text" }).click();
  const text = page.getByLabel("Text", { exact: true });
  await text.scrollIntoViewIfNeeded();
  if (info.project.name !== "mobile") {
    // Desktop: the tools sit beside the editor, so no thumbnail.
    await expect(mini).toBeHidden();
    return;
  }
  await expect(mini).toBeVisible();
  await expect(mini).toHaveAccessibleName(/Back to the editor \(Front\)/);
  // It draws the design (not just the shirt colour).
  await text.fill("WWWWWW");
  await expect
    .poll(() =>
      mini.locator("canvas").evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        let ink = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ink++;
        return ink > 50;
      }),
    )
    .toBe(true);
  // Tapping it goes back to the editor, and it disappears.
  await mini.click();
  await expect(page.locator("canvas[data-side=FRONT]").first()).toBeInViewport();
  await expect(mini).toBeHidden();
});
