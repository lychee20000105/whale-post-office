import * as T from "three";
const angle = (x, y, t) => x + t * atan2(sin(y - x), cos(y - x));
const { PI, sin, cos } = Math,
  TAU = PI * 2;
var V = (...args) => new T.Vector3(...args);
var C = (s2) => new T.Color(s2);
var clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
var lerp = (a, b, t) => a + (b - a) * t;
var ease = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const vectors = (length, z = 0, w = 0) => Array.from({ length }, () => new T.Vector4(0, 0, z, w));
function instanceMatrix(position, scale, pitch, yaw, roll, order) {
  const facing = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, order));
  return new T.Matrix4().compose(position, facing, scale);
}
function contents(bytes) {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  const start = bytes.byteOffset + ((size + 11) & ~7);
  return { header, data: ([off, n, type]) => new globalThis[type](bytes.buffer, start + off, n) };
}
function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
