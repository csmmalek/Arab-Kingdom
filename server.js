import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const BLOCKED_PREFIXES = [
  '/functions',
  '/backend',
  '/netlify-server',
  '/tests',
  '/tools',
  '/node_modules',
  '/android-res',
];

const BLOCKED_FILES = new Set([
  '/package.json',
  '/package-lock.json',
  '/server.js',
  '/firebase.json',
  '/firestore.rules',
  '/firestore.indexes.json',
  '/firebase-blueprint.json',
  '/capacitor.config.json',
  '/security_spec.md',
]);

app.use((req, res, next) => {
  const reqPath = decodeURIComponent(req.path || '/');
  if (
    reqPath.startsWith('/.')
    || BLOCKED_FILES.has(reqPath)
    || BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(`${prefix}/`))
  ) {
    return res.status(404).end();
  }
  return next();
});

app.use(express.static(__dirname, {
  dotfiles: 'ignore',
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('firebase-applet-config.json') || filePath.endsWith('.json')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Arab-Kingdom server listening on http://${HOST}:${PORT}`);
});
