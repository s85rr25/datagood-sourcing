// Browser stand-ins for the Node modules the server code imports. Demo build only.
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}
export function randomBytes(n: number) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return { toString: () => hex(b) };
}
function hasher(seed = "") {
  let data = seed;
  const h = { update: (s: string) => ((data += s), h), digest: () => fnv(data) + fnv(data + "1") + fnv(data + "2") + fnv(data + "3") };
  return h;
}
export const createHash = () => hasher();
export const createHmac = (_alg: string, key: string) => hasher(key);
export const timingSafeEqual = (a: { toString(): string }, b: { toString(): string }) => a.toString() === b.toString();
export class GoogleAuth {}
export class OAuth2Client {}
export const existsSync = () => false;
export const mkdirSync = () => undefined;
export const readFileSync = () => "";
export const writeFileSync = () => undefined;
export const join = (...p: string[]) => p.join("/");
export const dirname = (p: string) => p.split("/").slice(0, -1).join("/");
export default {};
