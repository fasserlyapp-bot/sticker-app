// Talks to Replicate (https://replicate.com), the AI service that changes the face.
//
// Models used:
//  - fofr/expression-editor: keeps the person's face and changes the expression
//    (smile, wink, open mouth, head turn...). Based on LivePortrait.
//  - 851-labs/background-remover: removes the background so the sticker is just the person.
//
// Both are looked up by name; the newest version is used automatically.

const API = 'https://api.replicate.com/v1';
const EXPRESSION_MODEL = 'fofr/expression-editor';
const BG_MODEL = '851-labs/background-remover';

const versionCache = {};

function token() {
  return process.env.REPLICATE_API_TOKEN || '';
}

function hasAI() {
  return Boolean(token());
}

async function call(path, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token()}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Replicate ${res.status}: ${body.detail || body.title || JSON.stringify(body)}`);
  }
  return body;
}

async function latestVersion(model) {
  if (!versionCache[model]) {
    const info = await call(`/models/${model}`);
    if (!info.latest_version) throw new Error(`No version found for ${model}`);
    versionCache[model] = info.latest_version.id;
  }
  return versionCache[model];
}

// Runs a model and waits for the result. Returns the output (usually a URL or list of URLs).
async function run(model, input) {
  const version = await latestVersion(model);
  let pred = await call('/predictions', {
    method: 'POST',
    headers: { Prefer: 'wait=60' },
    body: JSON.stringify({ version, input }),
  });
  const started = Date.now();
  while (!['succeeded', 'failed', 'canceled'].includes(pred.status)) {
    if (Date.now() - started > 5 * 60 * 1000) throw new Error('AI took too long');
    await new Promise((r) => setTimeout(r, 1500));
    pred = await call(`/predictions/${pred.id}`);
  }
  if (pred.status !== 'succeeded') throw new Error(`AI failed: ${pred.error || pred.status}`);
  return pred.output;
}

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function toDataUri(buf, mime = 'image/jpeg') {
  return `data:${mime};base64,${buf.toString('base64')}`;
}

// face: settings from expressions.js. Returns an image Buffer.
async function makeExpression(photoJpeg, face) {
  const out = await run(EXPRESSION_MODEL, {
    image: toDataUri(photoJpeg),
    ...face,
    crop_factor: 1.7,
    output_format: 'png',
  });
  const url = Array.isArray(out) ? out[0] : out;
  return download(url);
}

// Returns a PNG Buffer with a transparent background.
async function removeBackground(imageBuf) {
  const out = await run(BG_MODEL, { image: toDataUri(imageBuf, 'image/png') });
  const url = Array.isArray(out) ? out[0] : out;
  return download(url);
}

module.exports = { hasAI, makeExpression, removeBackground };
