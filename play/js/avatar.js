// Builds an avatar from the layers cut out of "Guitarcadia 2.0_Character Creator.psd".
// Colour layers are stored as a mask plus a shading overlay, so any colour keeps
// the original light and shadow. Line art is drawn untouched on top.

const BASE = 'assets/avatar/';
let manifest = null;
const images = new Map();

export const PALETTES = {
  skin: ['#f7f5d9', '#f3dcc0', '#ecc9a2', '#dcb084', '#c79465', '#a9744c', '#8a5d3d', '#6e4a31', '#574735', '#46362a'],
  eyes: ['#3b6fb6', '#4fa3d1', '#46b3a0', '#3f8f5a', '#7a9a3a', '#6b4a2b', '#9a6a35', '#8a8f98', '#7b4fb0', '#b03a48', '#3a3440'],
  hair: ['#2e2620', '#4a3426', '#6b4423', '#8c5a2b', '#b07a3a', '#d8b36a', '#efdc9a', '#a83a2a', '#d96a2b', '#c9c9c9', '#8a8a96', '#2f4f9a', '#3aa0c0', '#5aa04a', '#8a4ac0', '#d04a8a'],
  top: ['#d8433f', '#e8823a', '#f2c94c', '#5fb85a', '#2f8f6a', '#3aa7c9', '#2f5fa8', '#2a3a6a', '#7a4fb0', '#c94f8f', '#8c5a3a', '#e9e4d8', '#8a8f98', '#3a3d44'],
  legs: ['#2a3f7a', '#3a5ea8', '#6f8fc8', '#2a2f3a', '#4a4a52', '#6b4f3a', '#8a2a2a', '#2f5a3a', '#c9c2b0', '#7a4fb0'],
  feet: ['#d8433f', '#e8823a', '#f2c94c', '#5fb85a', '#3aa7c9', '#2f5fa8', '#7a4fb0', '#c94f8f', '#3a3d44', '#8a8f98']
};

export function defaultLook() {
  return {
    skin: '#f3dcc0', eyes: '#3b6fb6', hairStyle: 'hair:Swish', hair: '#6b4423',
    top: '#3aa7c9', legs: '#2a3f7a', feet: '#d8433f',
    topStyle: 'top:T-Shirt', legsStyle: 'legs:Skinny Jeans', feetStyle: 'feet:Sneakers copy 7',
    extras: [], c1: '#2a3a6a', c2: '#e9e4d8', guitar: true, hand: 'right'
  };
}

export function randomLook() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return { ...defaultLook(), skin: pick(PALETTES.skin), eyes: pick(PALETTES.eyes), hair: pick(PALETTES.hair),
    hairStyle: pick(hairStyles()), top: pick(PALETTES.top), legs: pick(PALETTES.legs), feet: pick(PALETTES.feet) };
}

export async function loadAvatarParts() {
  if (manifest) return manifest;
  manifest = await (await fetch(BASE + 'manifest.json')).json();
  return manifest;
}
export const hairStyles = () => Object.keys(manifest.items).filter(k => k.startsWith('hair:'));
export const avatarSize = () => manifest.size;

function img(src) {
  if (!images.has(src)) images.set(src, new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + src;
  }));
  return images.get(src);
}

async function tinted(layer, colour) {
  const m = await img(layer.mask);
  const c = document.createElement('canvas'); c.width = m.width; c.height = m.height;
  const x = c.getContext('2d');
  x.drawImage(m, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = colour; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  if (layer.shade) x.drawImage(await img(layer.shade), 0, 0);
  return c;
}

async function drawItem(ctx, key, look, opts) {
  const item = manifest.items[key];
  if (!item) return;
  for (const L of item.layers) {
    let src;
    if (L.role === 'tint') src = await tinted(L, look[L.slot] || L.base);
    else src = await img(L.src);
    ctx.save();
    ctx.globalAlpha = L.opacity;
    if (L.blend === 'multiply') ctx.globalCompositeOperation = 'multiply';
    if (L.eyes) {
      // pupils look where the character faces, clipped to the whites of the eyes
      const whites = item.layers.find(w => w.name === 'Base Colour');
      const w = await img(whites.src);
      const c = document.createElement('canvas'); c.width = ctx.canvas.width; c.height = ctx.canvas.height;
      const x = c.getContext('2d');
      x.drawImage(w, whites.x, whites.y);
      x.globalCompositeOperation = 'source-atop';
      x.drawImage(src, L.x + (opts.gaze || 0), L.y);
      ctx.drawImage(c, 0, 0);
    } else ctx.drawImage(src, L.x, L.y);
    ctx.restore();
  }
}

// Where the feet sit across the canvas (0..1), so shadows line up under them
// rather than under the middle of body plus guitar.
export function footX(look) {
  const f = manifest.items[look.feetStyle] || manifest.items['feet:Sneakers copy 7'];
  const L = f.layers[f.layers.length - 1];
  const x = (L.x + 105) / manifest.size[0];
  return look.hand === 'left' ? 1 - x : x;
}

// One item on its own, trimmed and fitted into a square, for inventory cells.
export async function renderItem(look, key, size = 96) {
  await loadAvatarParts();
  const item = manifest.items[key];
  const [w, h] = manifest.size;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (item.icon) ctx.drawImage(await img(item.icon.src), item.icon.x, item.icon.y);
  else await drawItem(ctx, key, look, { gaze: 0 });
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const out = document.createElement('canvas'); out.width = out.height = size;
  if (x1 < x0) return out;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = (size * 0.86) / Math.max(bw, bh);
  const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
  o.drawImage(c, x0, y0, bw, bh, (size - bw * k) / 2, (size - bh * k) / 2, bw * k, bh * k);
  return out;
}

// gaze: -1 left, 0 forward, 1 right. A left-handed look is drawn mirrored,
// headstock on the left.
export async function renderAvatar(look, { gaze = 0, scale = 1 } = {}) {
  await loadAvatarParts();
  const [w, h] = manifest.size;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const left = look.hand === 'left';
  const o = { gaze: (left ? -gaze : gaze) * 6 };
  await drawItem(ctx, 'body', look, o);
  await drawItem(ctx, look.legsStyle, look, o);
  await drawItem(ctx, look.feetStyle, look, o);
  await drawItem(ctx, look.topStyle, look, o);
  for (const e of (look.extras || []).filter(k => /^(neck|eyewear|facial):/.test(k))) await drawItem(ctx, e, look, o);
  await drawItem(ctx, look.hairStyle, look, o);
  for (const e of (look.extras || []).filter(k => k.startsWith('head:'))) await drawItem(ctx, e, look, o);
  if (look.guitar !== false) await drawItem(ctx, 'guitar:beginner', look, o);
  await drawItem(ctx, 'hands', look, o);
  if (scale === 1 && !left) return c;
  const s = document.createElement('canvas'); s.width = Math.round(w * scale); s.height = Math.round(h * scale);
  const sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high';
  if (left) { sx.translate(s.width, 0); sx.scale(-1, 1); }
  sx.drawImage(c, 0, 0, s.width, s.height);
  return s;
}
