// Turns face images into WhatsApp-ready stickers.
//
// WhatsApp rules (https://github.com/WhatsApp/stickers/blob/main/Android/README.md):
//  - Sticker: exactly 512x512 px, WebP, transparent background
//  - Static sticker: under 100 KB. Animated sticker: under 500 KB, each frame >= 8 ms, total <= 10 s
//  - Tray icon: 96x96 px PNG, under 50 KB
//  - A pack has 3 to 30 stickers, and cannot mix static and animated stickers

const path = require('path');
// Use the bundled Arabic font (Cairo) for captions, on any computer or server.
process.env.FONTCONFIG_FILE = process.env.FONTCONFIG_FILE || path.join(__dirname, '..', 'fonts', 'fonts.conf');
const sharp = require('sharp');

const SIZE = 512;
const MARGIN = 16; // WhatsApp recommends a 16 px margin around the art
const CAPTION_H = 110;
const STATIC_LIMIT = 100 * 1024;
const ANIMATED_LIMIT = 500 * 1024;

function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}

// Shrinks the uploaded photo so it is quick to send to the AI.
async function normalizePhoto(buf) {
  return sharp(buf).rotate().resize(768, 768, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
}

// Makes sure the image has a see-through background.
// If it already has one (background was removed), we just trim the empty edges.
// If not, we cut a circle from the middle of the photo, where the face usually is.
async function toCutout(buf) {
  const img = sharp(buf).ensureAlpha();
  const { channels } = await img.metadata();
  const stats = await sharp(buf).ensureAlpha().stats();
  const alpha = stats.channels[3];
  const hasTransparency = channels === 4 && alpha && alpha.min < 250;
  if (hasTransparency) {
    return sharp(buf).ensureAlpha().trim({ threshold: 1 }).png().toBuffer();
  }
  const { width, height } = await sharp(buf).metadata();
  const side = Math.min(width, height);
  const square = await sharp(buf)
    .extract({ left: Math.floor((width - side) / 2), top: Math.floor((height - side) / 2.6), width: side, height: side })
    .resize(512, 512)
    .png()
    .toBuffer();
  const mask = Buffer.from(`<svg width="512" height="512"><circle cx="256" cy="256" r="252" fill="#fff"/></svg>`);
  return sharp(square).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}

// Adds the white sticker border around the shape.
async function addOutline(png, thickness = 10) {
  const { width, height } = await sharp(png).metadata();
  const pad = thickness * 2;
  const padded = await sharp(png)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const alpha = await sharp(padded).extractChannel(3).blur(thickness / 2).threshold(8).toBuffer();
  const white = await sharp({
    create: { width: width + pad * 2, height: height + pad * 2, channels: 3, background: '#ffffff' },
  })
    .joinChannel(alpha)
    .png()
    .toBuffer();
  return sharp(white).composite([{ input: padded }]).png().toBuffer();
}

function captionSvg(text) {
  const t = escapeXml(text);
  const len = [...text].length;
  const fontSize = len > 10 ? 52 : len > 7 ? 62 : 72;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${CAPTION_H}">
      <text x="50%" y="${CAPTION_H - 28}" text-anchor="middle" font-family="Cairo" font-weight="900"
        font-size="${fontSize}" fill="#ffffff" stroke="#111111" stroke-width="12" stroke-linejoin="round"
        paint-order="stroke">${t}</text>
    </svg>`
  );
}

// Draws an emoji as a picture (needs a colour emoji font on the computer; skipped if missing).
const emojiCache = {};
async function emojiImage(emoji, size = 120) {
  if (!(emoji in emojiCache)) {
    emojiCache[emoji] = sharp({ text: { text: emoji, font: 'Noto Color Emoji', dpi: 400, rgba: true } })
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer()
      .catch(() => null);
  }
  return emojiCache[emoji];
}

// Places a cut-out face on the 512x512 canvas, with optional effects and a caption.
// opts: { caption, rotate, tint, scale, dx, dy, emoji }
async function composeFrame(cutout, opts = {}) {
  const { caption = '', rotate = 0, tint, scale = 1, dx = 0, dy = 0, emoji } = opts;
  const areaH = SIZE - MARGIN * 2 - (caption ? CAPTION_H - 30 : 0);
  const areaW = SIZE - MARGIN * 2;

  let face = sharp(cutout);
  if (tint) {
    const { width, height } = await sharp(cutout).metadata();
    const overlay = await sharp({ create: { width, height, channels: 4, background: tint } })
      .composite([{ input: cutout, blend: 'dest-in' }])
      .png()
      .toBuffer();
    face = sharp(cutout).composite([{ input: overlay, blend: 'soft-light' }]);
  }
  let faceBuf = await face.png().toBuffer();
  faceBuf = await addOutline(faceBuf);
  if (rotate) {
    faceBuf = await sharp(faceBuf).rotate(rotate, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  }
  const fitW = Math.round(areaW * Math.min(scale, 1.15));
  const fitH = Math.round(areaH * Math.min(scale, 1.15));
  faceBuf = await sharp(faceBuf).resize(fitW, fitH, { fit: 'inside' }).png().toBuffer();
  const meta = await sharp(faceBuf).metadata();

  const layers = [];
  let left = Math.round((SIZE - meta.width) / 2 + dx);
  let top = Math.round(MARGIN + (areaH - meta.height) / 2 + dy);
  // Keep the face fully inside the canvas
  if (left < 0 || top < 0 || left + meta.width > SIZE || top + meta.height > SIZE) {
    const cropLeft = Math.max(0, -left);
    const cropTop = Math.max(0, -top);
    const w = Math.min(meta.width - cropLeft, SIZE - Math.max(left, 0));
    const h = Math.min(meta.height - cropTop, SIZE - Math.max(top, 0));
    faceBuf = await sharp(faceBuf).extract({ left: cropLeft, top: cropTop, width: w, height: h }).png().toBuffer();
    left = Math.max(left, 0);
    top = Math.max(top, 0);
  }
  layers.push({ input: faceBuf, left, top });
  if (emoji) {
    const e = await emojiImage(emoji);
    if (e) layers.push({ input: e, left: SIZE - 120 - MARGIN, top: MARGIN });
  }
  if (caption) layers.push({ input: captionSvg(caption), left: 0, top: SIZE - CAPTION_H });

  return sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .png()
    .toBuffer();
}

// Saves a 512x512 PNG as a WebP that is small enough for WhatsApp.
async function toStaticWebp(png) {
  for (const quality of [85, 75, 65, 50, 40, 30]) {
    const out = await sharp(png).webp({ quality, alphaQuality: 90, effort: 6 }).toBuffer();
    if (out.length < STATIC_LIMIT) return out;
  }
  return sharp(png).resize(SIZE, SIZE).webp({ quality: 20, effort: 6 }).toBuffer();
}

// Joins frames (512x512 PNGs) into a looping animated WebP under 500 KB.
async function toAnimatedWebp(frames, delayMs = 120) {
  for (const quality of [70, 55, 40, 30, 20]) {
    const out = await sharp(frames, { join: { animated: true } })
      .webp({ quality, alphaQuality: 80, effort: 5, loop: 0, delay: frames.map(() => delayMs) })
      .toBuffer();
    if (out.length < ANIMATED_LIMIT) return out;
  }
  throw new Error('Animated sticker is too big for WhatsApp');
}

// A cheap, no-AI animation made by moving the same face around (used in demo mode).
function demoAnimationFrames(kind) {
  const n = 8;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    switch (kind) {
      case 'shake': return { rotate: Math.round(Math.sin(t) * 12) };
      case 'bounce': return { dy: Math.round(-Math.abs(Math.sin(t)) * 30) };
      case 'zoom': return { scale: 0.85 + 0.25 * Math.abs(Math.sin(t / 2)) };
      case 'tilt':
      default: return { rotate: Math.round(Math.sin(t) * 8), dx: Math.round(Math.sin(t) * 10) };
    }
  });
}

// 96x96 PNG pack icon.
async function makeTrayIcon(stickerWebp) {
  return sharp(stickerWebp).resize(96, 96).png({ compressionLevel: 9, palette: true }).toBuffer();
}

module.exports = {
  normalizePhoto,
  toCutout,
  composeFrame,
  toStaticWebp,
  toAnimatedWebp,
  demoAnimationFrames,
  makeTrayIcon,
  LIMITS: { STATIC_LIMIT, ANIMATED_LIMIT, SIZE },
};
