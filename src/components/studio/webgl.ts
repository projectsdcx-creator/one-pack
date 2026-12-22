/** Does this browser render WebGL? Kept apart from the 3D code so checking loads no three.js. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Renderer names of WebGL drawn by the CPU instead of a graphics chip. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render driver/i;

export function isSoftwareRendererName(name: string): boolean {
  return SOFTWARE.test(name);
}

/**
 * True when WebGL works but is drawn by the CPU (no usable graphics chip, a blocklisted
 * driver, a virtual machine, headless test browsers). A detailed shirt then costs hundreds
 * of milliseconds a frame, so the 3D preview switches to a light mode.
 */
export function isSoftwareRenderer(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return isSoftwareRendererName(name);
  } catch {
    return false;
  }
}
