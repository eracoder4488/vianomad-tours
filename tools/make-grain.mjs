// Generates the tiling film-grain texture used by the shared "film" layer.
// Pure noise, generated locally — no third-party asset.
import sharp from "sharp";
const N = 128;
const px = Buffer.alloc(N * N);
for (let i = 0; i < px.length; i++) {
  // sum of 3 uniforms ≈ gaussian, centred on mid-grey
  const g = (Math.random() + Math.random() + Math.random()) / 3;
  px[i] = Math.max(0, Math.min(255, Math.round(128 + (g - 0.5) * 255 * 1.6)));
}
await sharp(px, { raw: { width: N, height: N, channels: 1 } }).png({ compressionLevel: 9 }).toFile("public/media/fx/grain.png");
console.log("public/media/fx/grain.png");
