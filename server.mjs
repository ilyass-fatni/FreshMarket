import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST_DIR = resolve(__dirname, 'dist/FreshMarket/browser');
const DB_FILE = resolve(__dirname, 'db.json');
const JSON_SERVER_BIN = resolve(__dirname, 'node_modules/json-server/lib/bin.js');

const PUBLIC_PORT = Number(process.env['PORT']) || 3000;
const API_PORT =
  Number(process.env['JSON_SERVER_PORT']) || (PUBLIC_PORT === 3001 ? 3002 : 3001);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

if (!existsSync(DIST_DIR)) {
  console.error(`Build introuvable (${DIST_DIR}). Exécutez "npm run build" avant de démarrer.`);
  process.exit(1);
}

const apiChild = spawn(
  process.execPath,
  [JSON_SERVER_BIN, DB_FILE, '--host', '127.0.0.1', '--port', String(API_PORT)],
  { stdio: 'inherit', env: process.env },
);

let shuttingDown = false;

apiChild.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`json-server s'est arrêté de manière inattendue (code ${code ?? 1}).`);
    process.exit(code ?? 1);
  }
});

function readRequestBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', rejectBody);
  });
}

function forwardToApi(req, res, targetPath, body, attempt = 0) {
  const headers = { ...req.headers, host: `127.0.0.1:${API_PORT}` };
  delete headers['connection'];
  delete headers['transfer-encoding'];
  if (body.length > 0 || req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    headers['content-length'] = String(body.length);
  }

  const proxyReq = httpRequest(
    {
      hostname: '127.0.0.1',
      port: API_PORT,
      path: targetPath,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (err) => {
    if (err.code === 'ECONNREFUSED' && attempt < 20) {
      setTimeout(() => forwardToApi(req, res, targetPath, body, attempt + 1), 150);
      return;
    }
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'API temporairement indisponible' }));
    }
  });

  if (body.length > 0) {
    proxyReq.write(body);
  }
  proxyReq.end();
}

function serveFile(res, filePath, isHtmlIndex = false) {
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const cacheControl = isHtmlIndex || ext === '.html'
    ? 'no-cache'
    : 'public, max-age=86400';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  });
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  const rawUrl = req.url ?? '/';

  if (rawUrl === '/api' || rawUrl.startsWith('/api/') || rawUrl.startsWith('/api?')) {
    try {
      const body = await readRequestBody(req);
      const targetPath = rawUrl.slice(4) || '/';
      forwardToApi(req, res, targetPath, body);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Requête invalide' }));
    }
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const relativePath = pathname.replace(/^\/+/, '');
  const candidate = resolve(DIST_DIR, relativePath || 'index.html');

  if (candidate !== DIST_DIR && !candidate.startsWith(`${DIST_DIR}${sep}`)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    serveFile(res, candidate, relativePath === '' || relativePath === 'index.html');
    return;
  }

  // Ressource statique manquante (.jpg, .js, .css, etc.) -> 404 réel
  if (extname(pathname)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  // Fallback SPA Angular pour /cart, /login, /register, /products/:id, /admin/**
  serveFile(res, resolve(DIST_DIR, 'index.html'), true);
});

server.listen(PUBLIC_PORT, '0.0.0.0', () => {
  console.log(`FreshMarket prêt sur http://0.0.0.0:${PUBLIC_PORT} (API /api -> :${API_PORT})`);
});

function shutdown(signal) {
  shuttingDown = true;
  server.close(() => {
    apiChild.kill(signal);
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
