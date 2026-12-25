import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createBugSightServer, SECURITY_HEADERS } from '../server.js';

const ROOT_DIR = path.resolve(__dirname, '..');

function requestServer(
  port: number,
  method: string,
  reqPath: string,
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path: reqPath,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

describe('HTTP server, Nginx, and Dockerfile hardening', () => {
  let server: http.Server;
  let port = 0;

  beforeAll(async () => {
    server = createBugSightServer();
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          port = address.port;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('sends all security headers on GET, HEAD, /healthz, 405, and 403 responses', async () => {
    const expectedHeaderEntries = Object.entries(SECURITY_HEADERS);

    const health = await requestServer(port, 'GET', '/healthz');
    expect(health.status).toBe(200);
    expect(health.body).toBe('ok\n');
    for (const [key, val] of expectedHeaderEntries) {
      expect(health.headers[key.toLowerCase()]).toBe(val);
    }

    const headHealth = await requestServer(port, 'HEAD', '/healthz');
    expect(headHealth.status).toBe(200);
    expect(headHealth.body).toBe('');
    for (const [key, val] of expectedHeaderEntries) {
      expect(headHealth.headers[key.toLowerCase()]).toBe(val);
    }

    const postResp = await requestServer(port, 'POST', '/healthz');
    expect(postResp.status).toBe(405);
    expect(postResp.headers.allow).toBe('GET, HEAD');
    for (const [key, val] of expectedHeaderEntries) {
      expect(postResp.headers[key.toLowerCase()]).toBe(val);
    }

    const dotfileResp = await requestServer(port, 'GET', '/.env');
    expect(dotfileResp.status).toBe(403);
    for (const [key, val] of expectedHeaderEntries) {
      expect(dotfileResp.headers[key.toLowerCase()]).toBe(val);
    }

    const nestedDotfileResp = await requestServer(port, 'GET', '/foo/.git/config');
    expect(nestedDotfileResp.status).toBe(403);

    const nullByteResp = await requestServer(port, 'GET', '/index.html%00.png');
    expect(nullByteResp.status).toBe(403);
    for (const [key, val] of expectedHeaderEntries) {
      expect(nullByteResp.headers[key.toLowerCase()]).toBe(val);
    }
  });

  it('configures nginx.conf with server_tokens off, dotfile block, and security headers inside every location block', () => {
    const nginxConf = fs.readFileSync(path.join(ROOT_DIR, 'nginx.conf'), 'utf8');
    expect(nginxConf).toContain('server_tokens off;');
    expect(nginxConf).toContain('location ~ /\\.');
    expect(nginxConf).toContain('deny all;');
    expect(nginxConf).toContain('return 404;');

    const locationBlocks = nginxConf.match(/location\s+[^{]+\{[\s\S]*?\}/g) ?? [];
    expect(locationBlocks.length).toBeGreaterThanOrEqual(5);

    const requiredHeaders = [
      'Content-Security-Policy',
      'X-Frame-Options',
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
    ];

    for (const block of locationBlocks) {
      for (const header of requiredHeaders) {
        expect(block, `Missing ${header} in block:\n${block}`).toContain(header);
      }
    }
  });

  it('runs non-root nginx-unprivileged runtime stage on port 8080 in Dockerfile', () => {
    const dockerfile = fs.readFileSync(path.join(ROOT_DIR, 'Dockerfile'), 'utf8');
    expect(dockerfile).toContain('FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime');
    expect(dockerfile).not.toMatch(/FROM\s+nginx:1\.27-alpine\s+AS\s+runtime/);
    expect(dockerfile).toContain('EXPOSE 8080');
  });
});
