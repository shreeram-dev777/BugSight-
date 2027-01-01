import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createBugSightServer,
  SANDBOX_SECURITY_HEADERS,
  SECURITY_HEADERS,
} from '../server.js';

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

describe('HTTP server, Sandbox CSP, Nginx, and Dockerfile hardening', () => {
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

  it('keeps public/sandbox.html free of inline scripts and loads /sandbox-runner.js', () => {
    const sandboxHtml = fs.readFileSync(
      path.join(ROOT_DIR, 'public/sandbox.html'),
      'utf8',
    );
    expect(sandboxHtml).toContain('<script src="/sandbox-runner.js"></script>');
    expect(
      sandboxHtml.replace('<script src="/sandbox-runner.js"></script>', ''),
    ).not.toContain('<script');

    const runnerJs = fs.readFileSync(
      path.join(ROOT_DIR, 'public/sandbox-runner.js'),
      'utf8',
    );
    expect(runnerJs).toContain('if (window.self === window.top) return;');
    expect(runnerJs).toContain("source: 'bugsight-sandbox'");
    expect(runnerJs).toContain("kind: 'ready'");
    expect(runnerJs).toContain("data.source !== 'bugsight-host'");

    // Top-level execution guard: when opened directly outside an iframe, no listener or postMessage runs
    const topAddCalls: unknown[][] = [];
    const topPostCalls: unknown[][] = [];
    const topWin: Record<string, unknown> = {
      addEventListener: (...args: unknown[]) => topAddCalls.push(args),
      parent: { postMessage: (...args: unknown[]) => topPostCalls.push(args) },
    };
    topWin.self = topWin;
    topWin.top = topWin;
    new Function('window', runnerJs)(topWin);
    expect(topAddCalls).toHaveLength(0);
    expect(topPostCalls).toHaveLength(0);

    // Inside iframe (window.self !== window.top): registers listener and posts ready
    const childAddCalls: unknown[][] = [];
    const childPostCalls: unknown[][] = [];
    const childWin: Record<string, unknown> = {
      top: {},
      addEventListener: (...args: unknown[]) => childAddCalls.push(args),
      parent: { postMessage: (...args: unknown[]) => childPostCalls.push(args) },
    };
    childWin.self = childWin;
    new Function('window', runnerJs)(childWin);
    expect(childAddCalls).toHaveLength(1);
    expect(childAddCalls[0][0]).toBe('message');
    expect(childPostCalls).toEqual([
      [{ source: 'bugsight-sandbox', kind: 'ready' }, '*'],
    ]);
  });

  it('sends strict main CSP on standard routes and dedicated sandbox CSP on /sandbox.html and /sandbox-runner.js', async () => {
    const expectedMainHeaders = Object.entries(SECURITY_HEADERS);
    const expectedSandboxHeaders = Object.entries(SANDBOX_SECURITY_HEADERS);

    const health = await requestServer(port, 'GET', '/healthz');
    expect(health.status).toBe(200);
    expect(health.body).toBe('ok\n');
    for (const [key, val] of expectedMainHeaders) {
      expect(health.headers[key.toLowerCase()]).toBe(val);
    }

    const headHealth = await requestServer(port, 'HEAD', '/healthz');
    expect(headHealth.status).toBe(200);
    expect(headHealth.body).toBe('');
    for (const [key, val] of expectedMainHeaders) {
      expect(headHealth.headers[key.toLowerCase()]).toBe(val);
    }

    const postResp = await requestServer(port, 'POST', '/healthz');
    expect(postResp.status).toBe(405);
    expect(postResp.headers.allow).toBe('GET, HEAD');
    for (const [key, val] of expectedMainHeaders) {
      expect(postResp.headers[key.toLowerCase()]).toBe(val);
    }

    const dotfileResp = await requestServer(port, 'GET', '/.env');
    expect(dotfileResp.status).toBe(403);
    for (const [key, val] of expectedMainHeaders) {
      expect(dotfileResp.headers[key.toLowerCase()]).toBe(val);
    }

    const nullByteResp = await requestServer(port, 'GET', '/index.html%00.png');
    expect(nullByteResp.status).toBe(403);

    expect(fs.existsSync(path.join(ROOT_DIR, 'dist/sandbox.html'))).toBe(true);

    const sandboxHtmlResp = await requestServer(port, 'GET', '/sandbox.html');
    expect(sandboxHtmlResp.status).toBe(200);
    expect(sandboxHtmlResp.headers['content-type']).toBe(
      'text/html; charset=utf-8',
    );
    expect(sandboxHtmlResp.headers['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=(), payment=(), display-capture=()',
    );
    for (const [key, val] of expectedSandboxHeaders) {
      expect(sandboxHtmlResp.headers[key.toLowerCase()]).toBe(val);
    }

    const sandboxJsResp = await requestServer(
      port,
      'GET',
      '/sandbox-runner.js',
    );
    expect(sandboxJsResp.status).toBe(200);
    expect(sandboxJsResp.headers['content-type']).toBe(
      'application/javascript; charset=utf-8',
    );
    for (const [key, val] of expectedSandboxHeaders) {
      expect(sandboxJsResp.headers[key.toLowerCase()]).toBe(val);
    }

    const gtmInitResp = await requestServer(port, 'GET', '/gtm-init.js');
    expect(gtmInitResp.status).toBe(200);
    expect(gtmInitResp.headers['content-type']).toBe(
      'application/javascript; charset=utf-8',
    );
    expect(gtmInitResp.headers['cache-control']).toBe('no-cache');
    for (const [key, val] of expectedMainHeaders) {
      expect(gtmInitResp.headers[key.toLowerCase()]).toBe(val);
    }

    const mainCsp = SECURITY_HEADERS['Content-Security-Policy'];
    expect(mainCsp).toMatch(
      /script-src [^;]*'self'[^;]*https:\/\/www\.googletagmanager\.com/,
    );
    expect(mainCsp).toMatch(
      /script-src [^;]*https:\/\/\*\.google-analytics\.com/,
    );
    expect(mainCsp).not.toMatch(/script-src [^;]*'unsafe-inline'/);
    expect(mainCsp).not.toMatch(/script-src [^;]*'unsafe-eval'/);
    expect(mainCsp).toMatch(
      /connect-src [^;]*https:\/\/www\.googletagmanager\.com/,
    );
    expect(mainCsp).toMatch(
      /connect-src [^;]*https:\/\/\*\.google-analytics\.com/,
    );
    expect(mainCsp).toMatch(
      /img-src [^;]*https:\/\/www\.googletagmanager\.com/,
    );
    expect(mainCsp).toMatch(
      /img-src [^;]*https:\/\/\*\.google-analytics\.com/,
    );

    const sandboxCsp = SANDBOX_SECURITY_HEADERS['Content-Security-Policy'];
    expect(sandboxCsp).not.toContain('googletagmanager.com');
    expect(sandboxCsp).not.toContain('google-analytics.com');

    if (fs.existsSync(path.join(ROOT_DIR, 'dist/og-image.png'))) {
      const ogResp = await requestServer(port, 'GET', '/og-image.png');
      expect(ogResp.status).toBe(200);
      expect(ogResp.headers['content-type']).toBe('image/png');
      for (const [key, val] of expectedMainHeaders) {
        expect(ogResp.headers[key.toLowerCase()]).toBe(val);
      }
    }
  });

  it('configures nginx.conf with GET/HEAD restriction, server_tokens off, dotfile block, and dedicated sandbox headers', () => {
    const nginxConf = fs.readFileSync(path.join(ROOT_DIR, 'nginx.conf'), 'utf8');
    expect(nginxConf).toContain('server_tokens off;');
    expect(nginxConf).toContain('if ($request_method !~ ^(GET|HEAD)$)');
    expect(nginxConf).toContain('return 405;');
    expect(nginxConf).toContain('location ~ /\\.');
    expect(nginxConf).toContain('deny all;');
    expect(nginxConf).toContain('return 404;');
    expect(nginxConf).toContain(
      'location ~ ^/(?:sandbox\\.html|sandbox-runner\\.js)$',
    );
    expect(nginxConf).toContain('location = /gtm-init.js');

    const sandboxMatch = nginxConf.match(
      /location ~ \^\/\(\?:sandbox\\\.html\|sandbox-runner\\\.js\)\$\s*\{[\s\S]*?\}/,
    );
    expect(sandboxMatch).not.toBeNull();
    const sandboxBlock = sandboxMatch![0];
    expect(sandboxBlock).toContain(
      "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'none'; img-src 'none'; media-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'",
    );
    expect(sandboxBlock).toContain('X-Frame-Options "SAMEORIGIN" always');
    expect(sandboxBlock).toContain('Referrer-Policy "no-referrer" always');
    expect(sandboxBlock).toContain(
      'Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), display-capture=()" always',
    );
    expect(sandboxBlock).toContain('Cache-Control "no-cache" always');

    const locationBlocks = nginxConf.match(/location\s+[^{]+\{[\s\S]*?\}/g) ?? [];
    expect(locationBlocks.length).toBeGreaterThanOrEqual(7);

    const commonHeaders = [
      'Content-Security-Policy',
      'X-Frame-Options',
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
    ];

    for (const block of locationBlocks) {
      for (const header of commonHeaders) {
        expect(block, `Missing ${header} in block:\n${block}`).toContain(header);
      }
      if (!block.includes('sandbox\\.html')) {
        expect(block).toContain('X-Frame-Options "DENY" always');
        expect(block).toContain('https://www.googletagmanager.com');
        expect(block).toContain('https://*.google-analytics.com');
      }
    }
  });

  it('runs non-root nginx-unprivileged runtime stage on port 8080 in Dockerfile', () => {
    const dockerfile = fs.readFileSync(path.join(ROOT_DIR, 'Dockerfile'), 'utf8');
    expect(dockerfile).toContain(
      'FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime',
    );
    expect(dockerfile).not.toMatch(/FROM\s+nginx:1\.27-alpine\s+AS\s+runtime/);
    expect(dockerfile).toContain('EXPOSE 8080');
  });
});
