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
    expect(html).toContain('<meta name="twitter:card" content="summary" />');
    expect(html).toContain('name="twitter:title"');
    expect(html).toContain('name="twitter:description"');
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
});
