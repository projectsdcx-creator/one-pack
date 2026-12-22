import { describe, expect, it } from "vitest";
import { isSoftwareRendererName } from "../studio/webgl";

describe("isSoftwareRendererName", () => {
  it("spots CPU renderers", () => {
    for (const name of [
      "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      "llvmpipe (LLVM 17.0.6, 256 bits)",
      "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)",
      "Mesa softpipe",
    ])
      expect(isSoftwareRendererName(name)).toBe(true);
  });

  it("leaves graphics chips alone", () => {
    for (const name of [
      "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)",
      "Apple M2",
      "Adreno (TM) 650",
      "Mali-G78",
      "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)",
    ])
      expect(isSoftwareRendererName(name)).toBe(false);
  });
});
