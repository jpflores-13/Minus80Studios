import Phaser from 'phaser';

/** Art written for tiny textures is drawn this many times larger. */
export const HIRES = 8;

/**
 * Draws small code-art at high resolution and finishes it: soft dark outline (so it stands out from
 * any background), light from above, and a gentle rim. The result is (w + 2) × (h + 2) art pixels,
 * times HIRES, so show it at `oldScale / HIRES`.
 */
export function hiresTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
  o: { outline?: string; shade?: number } = {},
): void {
  const W = w * HIRES;
  const H = h * HIRES;
  const raw = `${key}-raw`;
  const g = scene.add.graphics();
  g.scaleCanvas(HIRES, HIRES);
  draw(g);
  g.generateTexture(raw, W, H);
  g.destroy();
  const source = scene.textures.get(raw).getSourceImage() as HTMLCanvasElement;
  finish(scene, key, source, o);
  scene.textures.remove(raw);
}

/** Outlines and lights an existing high-resolution drawing. */
export function finish(
  scene: Phaser.Scene,
  key: string,
  source: HTMLCanvasElement,
  o: { outline?: string; shade?: number } = {},
): void {
  const pad = HIRES;
  const W = source.width + pad * 2;
  const H = source.height + pad * 2;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, W, H)!;
  const c = tex.context;
  // Lit body: the art itself, brighter on top and darker below.
  const body = document.createElement('canvas');
  body.width = W;
  body.height = H;
  const b = body.getContext('2d')!;
  b.drawImage(source, pad, pad);
  b.globalCompositeOperation = 'source-atop';
  const shade = o.shade ?? 0.32;
  const lit = b.createLinearGradient(0, pad, 0, H - pad);
  lit.addColorStop(0, `rgba(255,255,255,${shade})`);
  lit.addColorStop(0.42, 'rgba(255,255,255,0)');
  lit.addColorStop(1, `rgba(0,0,20,${shade * 1.15})`);
  b.fillStyle = lit;
  b.fillRect(0, 0, W, H);
  // Silhouette, stamped around a circle, makes a smooth outline.
  const sil = document.createElement('canvas');
  sil.width = W;
  sil.height = H;
  const s = sil.getContext('2d')!;
  s.drawImage(source, pad, pad);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = o.outline ?? '#10202a';
  s.fillRect(0, 0, W, H);
  const r = HIRES * 0.55;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    c.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r);
  }
  c.drawImage(body, 0, 0);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

/**
 * Drop-in version: the texture keeps its old logical size (w × h, plus the 1-px outline margin when
 * outlined), so every existing scale, origin and display size still works, at 8x the detail.
 */
export function sharpTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
  o: { outline?: string | false; shade?: number } = {},
): void {
  if (scene.textures.exists(key)) return;
  if (o.outline === false) {
    const g = scene.add.graphics();
    g.scaleCanvas(HIRES, HIRES);
    draw(g);
    g.generateTexture(key, w * HIRES, h * HIRES);
    g.destroy();
  } else {
    hiresTexture(scene, key, w, h, draw, {
      ...(o.outline ? { outline: o.outline } : {}),
      ...(o.shade === undefined ? {} : { shade: o.shade }),
    });
  }
  const pad = o.outline === false ? 0 : 2;
  asLogical(scene, key, w + pad, h + pad);
}

/** Paints a canvas texture at 8x that behaves as if it were w × h. */
export function sharpCanvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w * HIRES, h * HIRES)!;
  t.context.scale(HIRES, HIRES);
  paint(t.context);
  t.refresh();
  asLogical(scene, key, w, h);
}

function asLogical(scene: Phaser.Scene, key: string, w: number, h: number): void {
  const texture = scene.textures.get(key);
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  const source = texture.source[0]!;
  source.resolution = HIRES;
  const frame = texture.get() as Phaser.Textures.Frame & {
    data: { sourceSize: { w: number; h: number } };
  };
  frame.data.sourceSize.w = w;
  frame.data.sourceSize.h = h;
}
