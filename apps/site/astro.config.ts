import tailwindcss from '@tailwindcss/vite';
import { SITE_ORIGIN } from '@whatssettled/core';
import { defineConfig } from 'astro/config';

// Every page is built to a file, so no Cloudflare adapter is needed. The Worker
// in src/worker handles only what files cannot. See ADR 0002.
export default defineConfig({
  site: SITE_ORIGIN,
  output: 'static',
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
