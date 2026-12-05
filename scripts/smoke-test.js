// Quick check that everything works without an API key.
// Makes a pack from a drawn test face (demo mode), then again with a fake AI,
// and checks every sticker follows WhatsApp's rules.
//   npm test

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ai = require('../src/ai');
const { newJob, runJob, OUTPUT_DIR } = require('../src/generator');

const FACE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800">
  <rect width="600" height="800" fill="#9ec5fe"/>
  <ellipse cx="300" cy="360" rx="190" ry="240" fill="#f1c27d"/>
  <circle cx="230" cy="320" r="22" fill="#222"/><circle cx="370" cy="320" r="22" fill="#222"/>
  <path d="M210 460 Q300 540 390 460" stroke="#a33" stroke-width="16" fill="none" stroke-linecap="round"/>
  <path d="M120 250 Q300 40 480 250" fill="#3b2314"/></svg>`;

async function check(job) {
  assert.strictEqual(job.status, 'done', job.error);
  for (const s of job.stickers) {
    const file = path.join(OUTPUT_DIR, job.id, s.file);
    const meta = await sharp(file, { animated: true }).metadata();
    const bytes = fs.statSync(file).size;
    assert.strictEqual(meta.format, 'webp');
    assert.strictEqual(meta.width, 512);
    assert.strictEqual(meta.pageHeight || meta.height, 512);
    assert.ok(meta.hasAlpha, `${s.file} has no transparency`);
    if (s.animated) {
      assert.ok(meta.pages > 1, `${s.file} is not animated`);
      assert.ok(bytes < 500 * 1024, `${s.file} too big: ${bytes}`);
    } else {
      assert.ok(bytes < 100 * 1024, `${s.file} too big: ${bytes}`);
    }
  }
  assert.ok(fs.existsSync(path.join(OUTPUT_DIR, job.id, 'whatsapp-sticker-packs.zip')));
  const sizes = job.stickers.map((s) => s.bytes);
  console.log(`  ${job.mode}: ${job.stickers.length} stickers OK, ${job.errors.length} errors, max ${Math.round(Math.max(...sizes) / 1024)} KB`);
}

(async () => {
  const photo = await sharp(Buffer.from(FACE_SVG)).jpeg().toBuffer();

  delete process.env.REPLICATE_API_TOKEN;
  const demo = await runJob(newJob(), photo, { packName: 'تجربة' });
  await check(demo);

  // Fake AI: returns the photo slightly changed, and a cut-out for background removal.
  process.env.REPLICATE_API_TOKEN = 'fake';
  // Changes brightness with the settings so animation frames differ, like real AI output would.
  ai.makeExpression = async (img, face) =>
    sharp(img).modulate({ brightness: 1 + Object.values(face).reduce((a, b) => a + Math.abs(b), 0) / 300 }).jpeg().toBuffer();
  ai.removeBackground = async (img) => {
    const { width: w, height: h } = await sharp(img).metadata();
    const mask = `<svg width="${w}" height="${h}"><ellipse cx="${w / 2}" cy="${h * 0.45}" rx="${w * 0.33}" ry="${h * 0.32}" fill="#fff"/></svg>`;
    return sharp(img).ensureAlpha().composite([{ input: Buffer.from(mask), blend: 'dest-in' }]).png().toBuffer();
  };
  const fake = await runJob(newJob(), photo, { packName: 'تجربة' });
  await check(fake);
  console.log('All good ✅');
})().catch((e) => { console.error(e); process.exit(1); });
