import webp from "@jsquash/webp/codec/dec/webp_dec.js";
import { ZSTDDecoder } from "zstddec";
import { decompress } from "fzstd";

export function bytesOf(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const raw = atob(text),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

let expand = decompress;
const ready = (async () => {
  if (!self.WebAssembly || (typeof window === "undefined" && self.name === "webp")) return;
  try {
    const decoder = new ZSTDDecoder();
    await decoder.init();
    expand = (input) => decoder.decode(input);
  } catch {} // Files still open with the JS decoder if the browser disables Wasm.
})();

// Restore each byte lane in place. The directory is at the end, after the vertex buffers.
export function readScene(text, kind = "scene") {
  const bytes = expand(bytesOf(text));
  if (kind === "sheet") return bytes;
  const fields = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  const end = fields.length - 2,
    temp = new Uint8Array(fields[end]);
  for (let i = end - 3 * fields[end + 1]; i < end; i += 3) {
    const base = fields[i],
      n = fields[i + 1],
      stride = fields[i + 2];
    temp.set(bytes.subarray(base, base + n));
    let k = 0;
    for (let c = 0; c < stride; c++) {
      let value = 0;
      for (let j = base + c; j < base + n; j += stride) bytes[j] = value += temp[k++];
    }
  }
  return bytes;
}
export async function decodeFile(kind, text) {
  await ready;
  return readScene(text, kind);
}

// WebKit decodes some large WebPs on its UI thread. Keep those in workers.
let codec;
async function imageData(bytes, flip) {
  const { width, height, data } = (await codec).decode(bytes);
  const pixels = new Uint8Array(data.buffer);
  if (flip) {
    const stride = width * 4,
      row = new Uint8Array(stride);
    for (let a = 0, b = (height - 1) * stride; a < b; a += stride, b -= stride) {
      row.set(pixels.subarray(a, a + stride));
      pixels.copyWithin(a, b, b + stride);
      pixels.set(row, b);
    }
  }
  return { width, height, data: pixels, oriented: flip };
}

if (typeof window === "undefined")
  self.onmessage = async ({ data: { id, init, bytes, flip, kind, text } }) => {
    if (init) {
      codec = webp({ wasmBinary: init }).catch(() => null);
      return;
    }
    try {
      const value = await (bytes ? imageData(bytes, flip) : decodeFile(kind, text));
      self.postMessage({ id, value }, [(value.data || value).buffer]);
    } catch {
      self.postMessage({ id });
    }
  };
