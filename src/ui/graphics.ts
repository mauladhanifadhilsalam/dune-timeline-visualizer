/** The graphics processor a browser says it draws with, in words, and whether it is likely the slower of two. */
export interface Graphics {
  name: string;
  /** Drawn by the processor itself, or by the small graphics processor built in beside it. */
  modest: boolean;
}

/** How the picture is being drawn: at what size, and how many frames a second (0 if not counted). */
export interface Drawing extends Graphics {
  width: number;
  height: number;
  rate: number;
}

/**
 * Browsers name it as the layer between them and the machine does: "ANGLE (NVIDIA, NVIDIA GeForce
 * RTX 4060 (0x00002882) Direct3D11 vs_5_0 ps_5_0, D3D11)", or "ANGLE (Apple, ANGLE Metal Renderer:
 * Apple M2, Unspecified Version)". Anything else is given as it is.
 */
export function readGraphics(raw: string): Graphics {
  const software = /swiftshader|llvmpipe|basic render|warp/i.test(raw);
  if (software) return { name: 'no graphics processor: drawn in software', modest: true };
  const inner = /^ANGLE \([^,]+, (.+?)(?:, [^,]*)?\)(?:, or similar)?$/.exec(raw)?.[1] ?? raw;
  const name = inner
    .replace(/^ANGLE Metal Renderer: /, '')
    .replace(/\s*\(0x[0-9a-f]+\)/i, '')
    .replace(/\s*Direct3D.*$/, '')
    .replace(/\((?:R|TM)\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { name: name || 'not known', modest: /\bintel\b(?!.*\barc\b)|radeon(?: vega \d+| \d{3}m)?(?: graphics)?$/i.test(name) };
}

/** What this drawing context is drawn with. */
export function graphicsOf(gl: WebGLRenderingContext | WebGL2RenderingContext): Graphics {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return readGraphics(String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''));
}
