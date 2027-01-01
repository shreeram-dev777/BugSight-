import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const CSP_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://www.googletagmanager.com https://*.google-analytics.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com",
  "connect-src 'self' https://generativelanguage.googleapis.com https://www.googletagmanager.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const SANDBOX_CSP_POLICY = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-eval'",
  "connect-src 'none'",
  "img-src 'none'",
  "media-src 'none'",
  "frame-ancestors 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

export const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP_POLICY,
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), display-capture=(self)',
};

export const SANDBOX_SECURITY_HEADERS = {
  'Content-Security-Policy': SANDBOX_CSP_POLICY,
  'X-Frame-Options': 'SAMEORIGIN',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), display-capture=()',
  'Cache-Control': 'no-cache',
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function sendTextResponse(
  res,
  statusCode,
  body,
  extraHeaders = {},
  baseHeaders = SECURITY_HEADERS,
) {
  res.writeHead(statusCode, {
    ...baseHeaders,
    'Content-Type': 'text/plain; charset=utf-8',
    ...extraHeaders,
  });
  res.end(body);
}

function sendFile(
  res,
  method,
  filePath,
  cacheControl,
  baseHeaders = SECURITY_HEADERS,
) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const headers = {
    ...baseHeaders,
    'Cache-Control': cacheControl,
    'Content-Type': contentType,
  };

  if (method === 'HEAD') {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on('open', () => {
    if (!res.headersSent) {
      res.writeHead(200, headers);
    }
    stream.pipe(res);
  });
  stream.on('error', () => {
    if (!res.headersSent) {
      sendTextResponse(res, 500, 'Internal Server Error\n', {}, baseHeaders);
    } else {
      res.destroy();
    }
  });
}

export function createBugSightServer() {
  return http.createServer((req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      sendTextResponse(
        res,
        405,
        method === 'HEAD' ? undefined : 'Method Not Allowed\n',
        { Allow: 'GET, HEAD' },
      );
      return;
    }

    const urlPath = (req.url || '/').split('?')[0];

    if (urlPath === '/healthz') {
      sendTextResponse(res, 200, method === 'HEAD' ? undefined : 'ok\n');
      return;
    }

    let decodedPath = '/';
    try {
      decodedPath = decodeURIComponent(urlPath);
    } catch {
      sendTextResponse(
        res,
        400,
        method === 'HEAD' ? undefined : 'Bad Request\n',
      );
      return;
    }

    // Reject null bytes and dotfile segments before resolving filesystem paths
    if (decodedPath.includes('\0') || /(^|\/)\./.test(decodedPath)) {
      sendTextResponse(
        res,
        403,
        method === 'HEAD' ? undefined : 'Forbidden\n',
      );
      return;
    }

    const isSandboxRoute =
      decodedPath === '/sandbox.html' || decodedPath === '/sandbox-runner.js';
    const baseHeaders = isSandboxRoute
      ? SANDBOX_SECURITY_HEADERS
      : SECURITY_HEADERS;

    const relativePath = decodedPath.replace(/^\/+/, '');
    const candidate = path.resolve(DIST_DIR, relativePath || 'index.html');

    // Guard against directory traversal outside dist/
    if (candidate !== DIST_DIR && !candidate.startsWith(`${DIST_DIR}${path.sep}`)) {
      sendTextResponse(
        res,
        403,
        method === 'HEAD' ? undefined : 'Forbidden\n',
      );
      return;
    }

    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const isAsset = candidate.startsWith(
        `${path.join(DIST_DIR, 'assets')}${path.sep}`,
      );
      sendFile(
        res,
        method,
        candidate,
        isSandboxRoute
          ? 'no-cache'
          : isAsset
            ? 'public, max-age=31536000, immutable'
            : 'no-cache',
        baseHeaders,
      );
      return;
    }

    if (isSandboxRoute) {
      sendTextResponse(
        res,
        404,
        method === 'HEAD' ? undefined : 'Not Found\n',
        {},
        baseHeaders,
      );
      return;
    }

    if (fs.existsSync(INDEX_HTML)) {
      sendFile(res, method, INDEX_HTML, 'no-cache', SECURITY_HEADERS);
      return;
    }

    sendTextResponse(res, 404, method === 'HEAD' ? undefined : 'Not Found\n');
  });
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const server = createBugSightServer();
  server.listen(PORT, HOST, () => {
    console.log(`BugSight server listening at http://localhost:${PORT}`);
  });
}
