/**
 * Chapter II gesture: a small offscreen canvas the visitor "paints" clear by
 * dragging. The cloud shader reads it as a mask (white = cleared); progress
 * is the mean cleared value. Low resolution on purpose: mist edges are soft,
 * uploads are tiny and sampling progress is cheap.
 */
export class MistMask {
  /** Soft (blurred) mask the shader samples. */
  readonly canvas: HTMLCanvasElement;
  /** Hard painted strokes; progress is measured here. */
  private paint: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private out: CanvasRenderingContext2D;
  private small: HTMLCanvasElement;
  /** Bumped on every change so the renderer knows to re-upload. */
  version = 0;
  private last: { x: number; y: number } | null = null;

  constructor(width = 160, height = 90) {
    this.paint = document.createElement("canvas");
    this.canvas = document.createElement("canvas");
    this.small = document.createElement("canvas");
    this.ctx = this.paint.getContext("2d", { willReadFrequently: true })!;
    this.out = this.canvas.getContext("2d")!;
    this.size(width, height);
    this.reset();
  }

  /** Match the viewport aspect so brush strokes stay round. */
  resize(aspect: number) {
    const w = 160;
    const h = Math.max(48, Math.round(w / Math.max(0.3, aspect)));
    if (this.canvas.height === h) return;
    this.size(w, h);
    this.reset();
  }

  private size(w: number, h: number) {
    for (const c of [this.paint, this.canvas]) {
      c.width = w;
      c.height = h;
    }
    this.small.width = Math.max(8, Math.round(w / 4));
    this.small.height = Math.max(8, Math.round(h / 4));
  }

  /** Cheap, universally supported blur: down-sample ×4 then up-sample with smoothing. */
  private refresh() {
    const sc = this.small.getContext("2d")!;
    sc.imageSmoothingEnabled = true;
    sc.clearRect(0, 0, this.small.width, this.small.height);
    sc.drawImage(this.paint, 0, 0, this.small.width, this.small.height);
    this.out.imageSmoothingEnabled = true;
    this.out.imageSmoothingQuality = "high";
    this.out.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.out.drawImage(this.small, 0, 0, this.canvas.width, this.canvas.height);
    this.version++;
  }

  reset() {
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(0, 0, this.paint.width, this.paint.height);
    this.last = null;
    this.refresh();
  }

  /** Paint at normalised screen coords (0..1, y down). Interpolates between moves. */
  stroke(nx: number, ny: number, radius = 0.09) {
    const { width: w, height: h } = this.paint;
    const x = nx * w;
    const y = ny * h;
    const r = radius * Math.sqrt(w * h) * 1.25; // scales with area, so phones clear as fast as desktops
    const from = this.last ?? { x, y };
    const dist = Math.hypot(x - from.x, y - from.y);
    const steps = Math.max(1, Math.ceil(dist / (r * 0.35)));
    for (let i = 1; i <= steps; i++) {
      const px = from.x + ((x - from.x) * i) / steps;
      const py = from.y + ((y - from.y) * i) / steps;
      this.dab(px, py, r);
    }
    this.last = { x, y };
    this.refresh();
  }

  endStroke() {
    this.last = null;
  }

  /** Fill everything (used when the mist dissolves on its own). */
  fill(k: number) {
    this.ctx.fillStyle = `rgba(255,255,255,${Math.min(1, Math.max(0, k))})`;
    this.ctx.fillRect(0, 0, this.paint.width, this.paint.height);
    this.refresh();
  }

  /** Mean cleared fraction (0..1), sampled on a coarse grid. */
  cleared(): number {
    const { width: w, height: h } = this.paint;
    const d = this.ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4 * 3) {
      sum += d[i];
      n++;
    }
    return sum / (n * 255);
  }

  private dab(x: number, y: number, r: number) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.55)");
    g.addColorStop(0.6, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    this.ctx.fillStyle = g;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }
}
