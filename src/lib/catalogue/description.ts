/** Listing texts from the garment's template (one per garment, CLAUDE.md section 7). Shared by the import and admin. */
export function renderDescription(
  garment: { name: string; descriptionTemplate: string | null },
  designTitle: string,
): string {
  const template =
    garment.descriptionTemplate ??
    `{{design}} printed on a ${garment.name.toLowerCase()}. Printed on demand in Zürich.`;
  return template.replaceAll("{{design}}", designTitle);
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** Description and SEO fields for a design on a garment. */
export function listingTexts(garment: { name: string; descriptionTemplate: string | null }, title: string) {
  const description = renderDescription(garment, title);
  return { description, seoTitle: `${title} ${garment.name}`, seoDescription: truncate(description, 155) };
}

/** URL slug: lowercase ASCII, hyphen-separated. "Zürich Skyline" → "zurich-skyline". */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
