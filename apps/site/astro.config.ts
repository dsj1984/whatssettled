import tailwindcss from '@tailwindcss/vite';
import { SITE_ORIGIN } from '@whatssettled/core';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';

/**
 * Astro builds one page for the Worker, which calls it for problems that have
 * no file. Everything else about the Worker is ours, so this small adapter is
 * enough. See ADR 0015.
 */
const worker: AstroIntegration = {
  name: 'whatssettled-worker',
  hooks: {
    'astro:config:done': ({ setAdapter }) =>
      setAdapter({
        name: 'whatssettled-worker',
        entrypointResolution: 'auto',
        serverEntrypoint: new URL('./src/problem-pages/render.ts', import.meta.url),
        supportedAstroFeatures: {
          staticOutput: 'stable',
          hybridOutput: 'stable',
          serverOutput: 'stable',
          sharpImageService: {
            support: 'unsupported',
            message: 'No page uses it.',
            suppress: 'all',
          },
        },
      }),
  },
};

// Every page but that one is built to a file. The Worker in src/worker handles
// only what files cannot. See ADR 0002.
export default defineConfig({
  site: SITE_ORIGIN,
  output: 'static',
  adapter: worker,
  trailingSlash: 'never',
  // The default drops the space at a line break between text and a link.
  compressHTML: true,
  // `/about` is about.html, which Cloudflare serves without a redirect.
  build: { format: 'file', inlineStylesheets: 'never' },
  vite: {
    plugins: [tailwindcss()],
    // The security policy allows no inline scripts, so never turn a small one into one.
    build: { assetsInlineLimit: 0 },
  },
});
