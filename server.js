// Web server: serves the app page and makes sticker packs from an uploaded photo.
// Start it with:  npm start   then open http://localhost:3000

const fs = require('fs');
const path = require('path');

// Load settings from a .env file if there is one (simple version, no extra package needed).
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const express = require('express');
const multer = require('multer');
const { newJob, getJob, runJob, OUTPUT_DIR } = require('./src/generator');
const ai = require('./src/ai');

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype)),
});

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
app.use(express.static(path.join(__dirname, 'public')));
app.use('/output', express.static(OUTPUT_DIR));

app.get('/api/status', (req, res) => {
  res.json({ mode: ai.hasAI() ? 'ai' : 'demo' });
});

app.post('/api/generate', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'ارفع صورة لوشك الأول' });
  const job = newJob();
  const packName = String(req.body.packName || '').slice(0, 40).trim() || 'ملصقاتي';
  runJob(job, req.file.buffer, { packName });
  res.json({ jobId: job.id, mode: job.mode });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'not found' });
  const { demoCutout, ...rest } = job;
  res.json(rest);
});

// Delete generated files older than 6 hours so the server does not fill up.
setInterval(() => {
  const cutoff = Date.now() - 6 * 3600 * 1000;
  for (const d of fs.readdirSync(OUTPUT_DIR)) {
    const p = path.join(OUTPUT_DIR, d);
    try {
      if (!d.startsWith('.') && fs.statSync(p).mtimeMs < cutoff) fs.rmSync(p, { recursive: true, force: true });
    } catch {}
  }
}, 30 * 60 * 1000).unref();

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Sticker app running on http://localhost:${port}  (mode: ${ai.hasAI() ? 'AI' : 'demo, no API key'})`);
});
