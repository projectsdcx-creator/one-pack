import { t } from "@/content/strings";

/** How a size code reads to customers and staff: "ONE" is "One size", others as they are. */
export function sizeLabel(code: string): string {
  return code === "ONE" ? t.sizes.one : code;
}
