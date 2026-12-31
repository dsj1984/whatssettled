import { defineConfig } from '@playwright/test';

const ORIGIN = 'http://localhost:8790';
const STAND_IN = 'http://localhost:8791';
const vars = {
  ORIGIN,
  OPEN: 'no',
  ALLOWED: 'github:1',
  TOP_PACE: 'github:1',
  GITHUB_ID: 'id',
  GITHUB_SECRET: 'secret',
  REVIEW_PASSWORD: 'a-long-password-for-tests',
  GITHUB_SITE: STAND_IN,
  GITHUB_API: STAND_IN,
  STATEMENTS: STAND_IN,
  JOBS_URL: `${STAND_IN}/data/jobs.json`,
  SAMPLES_URL: `${STAND_IN}/data/job-samples.json`,
};
const flags = Object.entries(vars).map(([name, value]) => `--var ${name}:${value}`);

// In Cloudflare's own runtime, with a database that is new each time.
export default defineConfig({
  testDir: './e2e',
  // One story: each step needs the one before.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github']] : 'list',
  use: {
    baseURL: ORIGIN,
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: 'node e2e/stand-in.ts', url: STAND_IN },
    {
      command: `rm -rf .wrangler/e2e && pnpm exec wrangler dev --port 8790 --test-scheduled --local-upstream localhost:8790 --persist-to .wrangler/e2e ${flags.join(' ')}`,
      url: ORIGIN,
    },
  ],
});
