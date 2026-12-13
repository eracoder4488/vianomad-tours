/**
 * Public files are served under a base path on GitHub Pages
 * (e.g. /vianomad-tours). next/link adds it to links automatically, but raw
 * media URLs (img src, srcset, WebGL textures, CSS) need it added by hand.
 * Empty locally, so `pnpm start` behaves as before.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefix a root-relative public path ("/media/…"). */
export const asset = (p: string) => (BASE_PATH && p.startsWith("/") && !p.startsWith("//") ? BASE_PATH + p : p);

/** Deep-copy a media manifest, prefixing every "/media/…" URL (srcset strings included). */
export function withBase<T>(value: T): T {
  if (!BASE_PATH) return value;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return v.replace(/(^|[\s,])\/media\//g, `$1${BASE_PATH}/media/`);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value) as T;
}
