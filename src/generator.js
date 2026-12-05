// Runs the whole job: photo -> AI expressions -> stickers -> WhatsApp packs (zip).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ZipArchive } = require('archiver');
const ai = require('./ai');
const st = require('./stickers');
const { EXPRESSIONS } = require('./expressions');

const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const CONCURRENCY = 4; // how many AI calls run at the same time

const jobs = new Map();

function newJob() {
  const id = crypto.randomBytes(8).toString('hex');
  const job = { id, status: 'working', done: 0, total: 0, stickers: [], errors: [], mode: ai.hasAI() ? 'ai' : 'demo' };
  jobs.set(id, job);
  return job;
}

function getJob(id) {
  return jobs.get(id);
}

async function pool(items, limit, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

// Gets a cut-out face (transparent background) for one set of expression settings.
async function faceFor(job, photo, faceSettings) {
  let img = photo;
  if (job.mode === 'ai') {
    img = await ai.makeExpression(photo, faceSettings);
    if (process.env.REMOVE_BACKGROUND !== 'false') {
      try {
        img = await ai.removeBackground(img);
      } catch (e) {
        job.errors.push(`background: ${e.message}`);
      }
    }
  } else if (job.demoCutout) {
    return job.demoCutout;
  }
  return st.toCutout(img);
}

async function buildSticker(job, photo, exp, dir) {
  let webp;
  if (!exp.animated) {
    const cutout = await faceFor(job, photo, exp.face);
    const demo = job.mode === 'demo' ? exp.demo || {} : {};
    const frame = await st.composeFrame(cutout, { caption: exp.caption, rotate: demo.rotate, tint: demo.tint, emoji: demo.emoji });
    webp = await st.toStaticWebp(frame);
  } else if (job.mode === 'ai') {
    const cutouts = [];
    for (const f of exp.frames) cutouts.push(await faceFor(job, photo, f));
    const frames = [];
    // play forward then back for a smooth loop
    const order = [...cutouts.keys(), ...[...cutouts.keys()].reverse().slice(1, -1)];
    for (const i of order) frames.push(await st.composeFrame(cutouts[i], { caption: exp.caption }));
    webp = await st.toAnimatedWebp(frames, 140);
  } else {
    const cutout = await faceFor(job, photo, {});
    const frames = [];
    for (const fx of st.demoAnimationFrames(exp.demo?.anim)) {
      frames.push(await st.composeFrame(cutout, { caption: exp.caption, emoji: exp.demo?.emoji, ...fx }));
    }
    webp = await st.toAnimatedWebp(frames, 90);
  }
  const file = `${exp.id}.webp`;
  fs.writeFileSync(path.join(dir, file), webp);
  return { id: exp.id, file, url: `/output/${job.id}/${file}`, animated: Boolean(exp.animated), emojis: exp.emoji, caption: exp.caption, bytes: webp.length };
}

async function zipPacks(job, dir, packName) {
  const groups = [
    { key: 'static', animated: false, list: job.stickers.filter((s) => !s.animated) },
    { key: 'animated', animated: true, list: job.stickers.filter((s) => s.animated) },
  ].filter((g) => g.list.length >= 3); // WhatsApp needs at least 3 stickers per pack

  const contents = { android_play_store_link: '', ios_app_store_link: '', sticker_packs: [] };
  const zipPath = path.join(dir, 'whatsapp-sticker-packs.zip');
  const out = fs.createWriteStream(zipPath);
  const zip = new ZipArchive({ zlib: { level: 9 } });
  zip.pipe(out);

  for (const g of groups) {
    const identifier = `${job.id}_${g.key}`;
    const tray = await st.makeTrayIcon(fs.readFileSync(path.join(dir, g.list[0].file)));
    zip.append(tray, { name: `${identifier}/tray.png` });
    for (const s of g.list.slice(0, 30)) zip.file(path.join(dir, s.file), { name: `${identifier}/${s.file}` });
    contents.sticker_packs.push({
      identifier,
      name: g.animated ? `${packName} (متحرك)` : packName,
      publisher: 'Sticker App',
      tray_image_file: 'tray.png',
      image_data_version: '1',
      avoid_cache: false,
      publisher_email: '',
      publisher_website: '',
      privacy_policy_website: '',
      license_agreement_website: '',
      animated_sticker_pack: g.animated,
      stickers: g.list.slice(0, 30).map((s) => ({ image_file: s.file, emojis: s.emojis })),
    });
  }
  zip.append(JSON.stringify(contents, null, 2), { name: 'contents.json' });
  await zip.finalize();
  await new Promise((r, j) => { out.on('close', r); out.on('error', j); });
  return `/output/${job.id}/whatsapp-sticker-packs.zip`;
}

async function runJob(job, uploadBuf, { packName = 'ملصقاتي', count } = {}) {
  const dir = path.join(OUTPUT_DIR, job.id);
  fs.mkdirSync(dir, { recursive: true });
  try {
    const photo = await st.normalizePhoto(uploadBuf);
    if (job.mode === 'demo') job.demoCutout = await st.toCutout(photo);
    const list = count ? EXPRESSIONS.slice(0, count) : EXPRESSIONS;
    job.total = list.length;
    await pool(list, job.mode === 'ai' ? CONCURRENCY : 2, async (exp) => {
      try {
        job.stickers.push(await buildSticker(job, photo, exp, dir));
      } catch (e) {
        job.errors.push(`${exp.id}: ${e.message}`);
      } finally {
        job.done++;
      }
    });
    const order = list.map((e) => e.id);
    job.stickers.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    if (!job.stickers.length) throw new Error(job.errors[0] || 'No stickers were made');
    job.zip = await zipPacks(job, dir, packName);
    job.status = 'done';
  } catch (e) {
    job.status = 'failed';
    job.error = e.message;
  }
  delete job.demoCutout;
  return job;
}

module.exports = { newJob, getJob, runJob, OUTPUT_DIR };
