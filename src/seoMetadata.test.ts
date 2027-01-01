import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(__dirname, '..');

describe('SEO & crawler metadata', () => {
  it('configures title, ~150 char description, canonical, Open Graph, Twitter cards, and valid JSON-LD SoftwareApplication in index.html', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');

    expect(html).toContain('name="google-site-verification"');
    expect(html).toContain(
      'content="pNziy5xK1u2ZnWbNDbEg_G6JTzREirYfcav_7MjZSz0"',
    );
    expect(html).toContain(
      '<title>BugSight - Proactive AI Coding Companion &amp; Real-Time Bug Debugger</title>',
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://bugsight-ai.cloud.run/" />',
    );
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('<meta property="og:type" content="website" />');
    expect(html).toContain(
      '<meta property="og:url" content="https://bugsight-ai.cloud.run/" />',
    );
    expect(html).toContain('property="og:image"');
    expect(html).toContain(
      'content="https://bugsight-ai.cloud.run/og-image.png"',
    );
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:image:height" content="630" />');
    expect(html).toContain('<meta property="og:image:type" content="image/png" />');
    expect(html).toContain(
      '<meta name="twitter:card" content="summary_large_image" />',
    );
    expect(html).toContain('name="twitter:title"');
    expect(html).toContain('name="twitter:description"');
    expect(html).toContain('name="twitter:image"');
    expect(html).toContain(
      '<meta name="twitter:url" content="https://bugsight-ai.cloud.run/" />',
    );

    const descMatch = html.match(
      /<meta[\s\S]*?name="description"[\s\S]*?content="([^"]+)"[\s\S]*?\/>/,
    );
    expect(descMatch).not.toBeNull();
    expect(descMatch![1].length).toBeGreaterThanOrEqual(135);
    expect(descMatch![1].length).toBeLessThanOrEqual(165);

    const ldMatch = html.match(
      /<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/,
    );
    expect(ldMatch).not.toBeNull();
    const jsonLd = JSON.parse(ldMatch![1]) as Record<string, unknown>;
    expect(jsonLd['@type']).toBe('SoftwareApplication');
    expect(jsonLd.applicationCategory).toBe('DeveloperApplication');
    expect(jsonLd.url).toBe('https://bugsight-ai.cloud.run/');
    expect(jsonLd.image).toBe('https://bugsight-ai.cloud.run/og-image.png');
    expect(jsonLd.offers).toMatchObject({
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    });
  });

  it('includes valid public/robots.txt and public/sitemap.xml pointing to https://bugsight-ai.cloud.run/', () => {
    const robots = fs.readFileSync(
      path.join(ROOT_DIR, 'public/robots.txt'),
      'utf8',
    );
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Sitemap: https://bugsight-ai.cloud.run/sitemap.xml');

    const sitemap = fs.readFileSync(
      path.join(ROOT_DIR, 'public/sitemap.xml'),
      'utf8',
    );
    expect(sitemap).toContain('<loc>https://bugsight-ai.cloud.run/</loc>');
  });

  it('includes Google-Search-compliant favicon assets, 1200x630 og-image.png, head links, site name, and server/nginx MIME rules', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    expect(html).toContain('<meta name="application-name" content="BugSight" />');
    expect(html).toContain('<meta property="og:site_name" content="BugSight" />');
    expect(html).toContain(
      '<link rel="icon" href="/favicon.ico" sizes="48x48 32x32" type="image/x-icon" />',
    );
    expect(html).toContain(
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    );
    expect(html).toContain(
      '<link rel="icon" href="/favicon-48x48.png" sizes="48x48" type="image/png" />',
    );
    expect(html).toContain(
      '<link rel="icon" href="/favicon-96x96.png" sizes="96x96" type="image/png" />',
    );
    expect(html).toContain(
      '<link rel="icon" href="/favicon-192x192.png" sizes="192x192" type="image/png" />',
    );
    expect(html).toContain('href="/apple-touch-icon.png"');
    expect(html).toContain('rel="apple-touch-icon"');

    const svg = fs.readFileSync(path.join(ROOT_DIR, 'public/favicon.svg'), 'utf8');
    expect(svg).toContain('#0B0F14');
    expect(svg).toContain('#34D399');

    // Verify PNG IHDR dimensions (width & height at bytes 16..24)
    const pngDim = (file: string): [number, number] => {
      const buf = fs.readFileSync(path.join(ROOT_DIR, 'public', file));
      expect(buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
      return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
    };
    expect(pngDim('og-image.png')).toEqual([1200, 630]);
    expect(pngDim('favicon-48x48.png')).toEqual([48, 48]);
    expect(pngDim('favicon-96x96.png')).toEqual([96, 96]);
    expect(pngDim('favicon-192x192.png')).toEqual([192, 192]);
    expect(pngDim('apple-touch-icon.png')).toEqual([180, 180]);

    // Verify ICO header has 48x48 and 32x32 entries
    const ico = fs.readFileSync(path.join(ROOT_DIR, 'public/favicon.ico'));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const dims = Array.from({ length: count }, (_, idx) => [
      ico.readUInt8(6 + idx * 16),
      ico.readUInt8(7 + idx * 16),
    ]);
    expect(dims).toEqual([
      [48, 48],
      [32, 32],
    ]);

    const serverJs = fs.readFileSync(path.join(ROOT_DIR, 'server.js'), 'utf8');
    expect(serverJs).toContain("'.ico': 'image/x-icon'");
    expect(serverJs).toContain("'.png': 'image/png'");
    expect(serverJs).toContain("'.svg': 'image/svg+xml'");

    const nginxConf = fs.readFileSync(path.join(ROOT_DIR, 'nginx.conf'), 'utf8');
    expect(nginxConf).toContain('og-image\\.png');
    expect(nginxConf).toContain('favicon');
    expect(nginxConf).toContain('try_files $uri =404');
  });

  it('installs Google Tag (GTM-NP5GQ946) right after <head> using external /gtm-init.js without inline JS', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
    expect(headMatch).not.toBeNull();
    const headHtml = headMatch![1];

    const gtmTag =
      '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NP5GQ946"></script>';
    const initTag = '<script src="/gtm-init.js"></script>';
    expect(headHtml).toContain(gtmTag);
    expect(headHtml).toContain(initTag);
    expect(headHtml.indexOf(gtmTag)).toBeLessThan(headHtml.indexOf('<meta charset="UTF-8" />'));

    // Ensure no inline JavaScript <script> blocks exist in index.html (JSON-LD is non-executable data)
    const inlineJsScripts = Array.from(
      html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi),
    ).filter((match) => {
      const attrs = match[1];
      const body = match[2].trim();
      const isJsonLd = /type\s*=\s*["']application\/ld\+json["']/i.test(attrs);
      const hasSrc = /\bsrc\s*=/i.test(attrs);
      return !isJsonLd && !hasSrc && body.length > 0;
    });
    expect(inlineJsScripts).toHaveLength(0);

    const gtmInitJs = fs.readFileSync(
      path.join(ROOT_DIR, 'public/gtm-init.js'),
      'utf8',
    );
    const preExisting = [{ custom: true }];
    const mockWin: Record<string, unknown> = { dataLayer: preExisting };
    new Function('window', gtmInitJs)(mockWin);

    expect(mockWin.dataLayer).toBe(preExisting);
    expect(typeof mockWin.gtag).toBe('function');
    expect(preExisting.length).toBe(2);
    const gtagArgs = Array.from(preExisting[1] as unknown as ArrayLike<unknown>);
    expect(gtagArgs[0]).toBe('js');
    expect(gtagArgs[1]).toBeInstanceOf(Date);
  });
});
