#!/usr/bin/env node
/**
 * Asset pipeline (docs/ASSET_PIPELINE.md).
 *
 * Inputs : assets/originals/PROVENANCE.json + originals (kept out of git),
 *          tools/asset-config.json (which file per scene, focal points, copy).
 * Outputs: public/media/<scene>/{landscape,portrait}-<w>.{avif,webp,jpg}
 *          public/media/<scene>/{landscape,portrait}-depth.png  (near = white)
 *          lib/generated/media.json  (consumed by the app)
 *          assets/manifest.example.json  (tracked asset manifest with real sizes)
 *
 * Depth: Depth Anything V2 (small) via transformers.js, estimated on each
 * exact crop. Approximate visible geometry only — not survey data.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env, pipeline, RawImage } from "@huggingface/transformers";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const rel = (...p) => path.join(ROOT, ...p);
const DEPTH_MODEL = "onnx-community/depth-anything-v2-small";

env.cacheDir = rel(".cache", "models");

// Optional named media set (e.g. `--set preview`): separate config, output dir and manifest,
// so local-only/unlicensed preview images never overwrite or mix with the default set.
const setArg = process.argv.indexOf("--set");
const SET = setArg > -1 ? process.argv[setArg + 1] : null;
if (SET && !/^[a-z0-9-]+$/.test(SET)) throw new Error(`bad --set name: ${SET}`);
const config = JSON.parse(await readFile(rel("tools", SET ? `asset-config.${SET}.json` : "asset-config.json"), "utf8"));
const mediaBase = SET ? `/media/${SET}` : "/media";
const provenance = JSON.parse(await readFile(rel("assets", "originals", "PROVENANCE.json"), "utf8"));

const LAYOUTS = {
  landscape: { aspect: 16 / 9, widths: [1280, 1920, 2560], jpg: 1920, texture: 2560, depthW: 1024 },
  portrait: { aspect: 9 / 16, widths: [720, 1080, 1440], jpg: 1080, texture: 1080, depthW: 576 },
};

/** Largest crop of the given aspect containing the focal point as centrally as possible. */
function cropBox(W, H, aspect, [fx, fy]) {
  let w = W, h = Math.round(W / aspect);
  if (h > H) { h = H; w = Math.round(H * aspect); }
  const left = Math.round(Math.min(W - w, Math.max(0, fx * W - w / 2)));
  const top = Math.round(Math.min(H - h, Math.max(0, fy * H - h / 2)));
  // focal point re-expressed inside the crop
  const focal = [+(((fx * W) - left) / w).toFixed(3), +(((fy * H) - top) / h).toFixed(3)];
  return { left, top, width: w, height: h, focal };
}

let estimator;
async function depthFor(buf, outW, outH) {
  estimator ??= await pipeline("depth-estimation", DEPTH_MODEL, { dtype: "fp32" });
  const { data, info } = await sharp(buf).resize({ width: 1036, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const img = new RawImage(new Uint8ClampedArray(data), info.width, info.height, 3);
  const out = await estimator(img);
  const t = out.predicted_depth; // relative inverse depth: larger = nearer
  const [h, w] = t.dims.slice(-2);
  const src = t.data;
  // robust normalisation (1st–99th percentile) so outliers don't flatten the map
  const sorted = Float32Array.from(src).sort();
  const lo = sorted[Math.floor(sorted.length * 0.01)];
  const hi = sorted[Math.floor(sorted.length * 0.99)];
  const u8 = new Uint8Array(w * h);
  for (let i = 0; i < u8.length; i++) u8[i] = Math.round(255 * Math.min(1, Math.max(0, (src[i] - lo) / (hi - lo || 1))));
  // slight blur reduces mesh tearing at depth discontinuities
  return sharp(Buffer.from(u8), { raw: { width: w, height: h, channels: 1 } })
    .resize(outW, outH, { fit: "fill" })
    .blur(1.2)
    .toColourspace("b-w")
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const bytes = async (p) => (await stat(p)).size;

const manifestScenes = {};
const trackedAssets = [];

for (const [sceneId, sc] of Object.entries(config.scenes)) {
  const prov = provenance.find((p) => p.id === sc.provenanceId);
  if (!prov) throw new Error(`No provenance entry "${sc.provenanceId}" for scene ${sceneId}`);
  const original = rel("assets", "originals", path.basename(prov.localFile));
  const origBuf = await readFile(original);
  const sha = createHash("sha256").update(origBuf).digest("hex");
  if (prov.sha256 && prov.sha256 !== sha) throw new Error(`sha256 mismatch for ${original}`);
  const meta = await sharp(origBuf).rotate().metadata();
  const W = meta.autoOrient?.width ?? meta.width;
  const H = meta.autoOrient?.height ?? meta.height;

  const outDir = SET ? rel("public", "media", SET, sceneId) : rel("public", "media", sceneId);
  await mkdir(outDir, { recursive: true });
  const sets = {};

  for (const [layout, L] of Object.entries(LAYOUTS)) {
    const box = cropBox(W, H, L.aspect, sc.focal[layout]);
    const cropped = await sharp(origBuf).rotate().extract({ left: box.left, top: box.top, width: box.width, height: box.height }).toBuffer();
    const set = { width: 0, height: 0, focal: box.focal, avif: [], webp: [], jpg: "", texture: "", depth: "", bytes: {} };
    const widths = L.widths.filter((w) => w <= box.width);
    if (!widths.length) widths.push(box.width);
    for (const w of widths) {
      const h = Math.round(w / L.aspect);
      const base = sharp(cropped).resize(w, h);
      for (const [fmt, opts] of [["avif", { quality: 52, effort: 6 }], ["webp", { quality: 80 }]]) {
        const file = `${layout}-${w}.${fmt}`;
        await base.clone()[fmt](opts).toFile(path.join(outDir, file));
        set[fmt].push(`${mediaBase}/${sceneId}/${file} ${w}w`);
        set.bytes[file] = await bytes(path.join(outDir, file));
      }
    }
    const jpgW = Math.min(L.jpg, box.width);
    const jpgFile = `${layout}-${jpgW}.jpg`;
    await sharp(cropped).resize(jpgW, Math.round(jpgW / L.aspect)).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(outDir, jpgFile));
    set.jpg = `${mediaBase}/${sceneId}/${jpgFile}`;
    set.bytes[jpgFile] = await bytes(path.join(outDir, jpgFile));

    const texW = Math.min(L.texture, box.width);
    const texH = Math.round(texW / L.aspect);
    const texFile = `${layout}-tex-${texW}.webp`;
    await sharp(cropped).resize(texW, texH).webp({ quality: 82 }).toFile(path.join(outDir, texFile));
    set.texture = `${mediaBase}/${sceneId}/${texFile}`;
    set.bytes[texFile] = await bytes(path.join(outDir, texFile));
    set.width = texW;
    set.height = texH;

    process.stdout.write(`  ${sceneId}/${layout}: estimating depth… `);
    const dW = L.depthW;
    const dH = Math.round(dW / L.aspect);
    const depthPng = await depthFor(cropped, dW, dH);
    const depthFile = `${layout}-depth.png`;
    await writeFile(path.join(outDir, depthFile), depthPng);
    set.depth = `${mediaBase}/${sceneId}/${depthFile}`;
    set.bytes[depthFile] = depthPng.length;
    console.log("done");

    set.avif = set.avif.join(", ");
    set.webp = set.webp.join(", ");
    sets[layout] = set;
  }

  manifestScenes[sceneId] = {
    id: sceneId,
    location: sc.location,
    alt: sc.alt,
    credit: prov.requiredAttributionText,
    creator: prov.creator,
    license: prov.license,
    licenseUrl: prov.licenseUrl ?? null,
    sourceUrl: prov.commonsPageUrl ?? prov.sourceUrl ?? null,
    depthModel: "Depth Anything V2 Small",
    landscape: sets.landscape,
    portrait: sets.portrait,
  };

  trackedAssets.push({
    id: sceneId,
    status: "test-asset (freely licensed; review before production)",
    location: sc.location,
    sourceUrl: prov.commonsPageUrl,
    creator: prov.creator,
    license: prov.license,
    licenseUrl: prov.licenseUrl ?? null,
    attribution: prov.requiredAttributionText,
    locationEvidence: prov.locationEvidence,
    original: { file: path.basename(prov.localFile), width: W, height: H, bytes: origBuf.length, sha256: sha },
    derivatives: "cropped, resized, re-encoded; depth map estimated (Depth Anything V2 Small)",
    desktopPath: sets.landscape.jpg,
    mobilePath: sets.portrait.jpg,
    depthPath: { landscape: sets.landscape.depth, portrait: sets.portrait.depth },
    bytes: { landscape: sets.landscape.bytes, portrait: sets.portrait.bytes },
    reviewStatus: "pending user review",
  });
}

await mkdir(rel("lib", "generated"), { recursive: true });
const manifestFile = SET ? `media.${SET}.json` : "media.json";
await writeFile(rel("lib", "generated", manifestFile), JSON.stringify({ generatedAt: new Date().toISOString(), set: SET ?? "default", scenes: manifestScenes }, null, 2) + "\n");
if (!SET) await writeFile(rel("assets", "manifest.example.json"), JSON.stringify({ assets: trackedAssets }, null, 2) + "\n");
console.log(`wrote lib/generated/${manifestFile}${SET ? "" : " and assets/manifest.example.json"}`);
