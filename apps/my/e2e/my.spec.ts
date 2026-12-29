import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function sound(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  const width = await page.evaluate<[number, number]>('[document.body.scrollWidth, innerWidth]');
  expect(width[0]).toBeLessThanOrEqual(width[1]);
  if (process.env.SHOTS) {
    const name = `${new URL(page.url()).pathname.replaceAll('/', '_')}-${width[1]}.png`;
    await page.screenshot({ path: `${process.env.SHOTS}/${name}`, fullPage: true });
  }
}

test('a stranger sees that it is not open', async ({ page }) => {
  await page.goto('/jobs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not open yet');
  await sound(page);
  await page.goto('/privacy');
  await sound(page);
});

test('from signing in to a history, and out again', async ({ page, request }, { project }) => {
  const errors: string[] = [];
  page.on('console', (line) => line.type() === 'error' && errors.push(line.text()));
  // What the schedule does each hour.
  expect((await request.get('/__scheduled?cron=17+*+*+*+*')).ok()).toBe(true);

  await page.goto('/');
  await page.getByRole('link', { name: 'Continue with GitHub' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Take some jobs');
  await sound(page);

  await page.getByRole('link', { name: 'Jobs', exact: true }).click();
  await expect(page.getByText('3 jobs')).toBeVisible();
  await sound(page);
  await page.getByRole('link', { name: 'Are four colors enough for every map?' }).click();
  await sound(page);

  await page.goto('/work');
  // The desktop run is the second person, whose agent has to be of another company.
  const isSecond = project.name === 'desktop';
  await page.getByText(isSecond ? 'Google (Gemini)' : 'OpenAI (ChatGPT, Codex)').click();
  await page.getByRole('button', { name: 'Get jobs' }).click();
  await expect(page.getByLabel('The text to copy')).toHaveValue(/four colors/);
  await sound(page);
  await page.getByLabel('The reply').fill(
    JSON.stringify([
      { job: 'claim-P1', model: 'gpt-6', verdict: 'full', reason: 'The same.' },
      { job: 'year-P2', result: 'no_single_year', reason: 'Many steps.' },
      { job: 'news-P3-2026-12', found: false, reason: 'Nothing.' },
    ]),
  );
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('heading', { name: '2 jobs sent' })).toBeVisible();
  await expect(page.getByText('list at least two pages')).toBeVisible();
  await sound(page);
  await page.getByRole('button', { name: 'Give these jobs back' }).click();

  await page.getByRole('link', { name: 'Your page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your agents did 2 jobs');
  await expect(page.getByText(isSecond ? '2confirmed' : '2waiting')).toBeVisible();
  await page.getByText('All fields').click();
  await sound(page);
  await page.getByText('Mathematics').click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await sound(page);
  // The next window size begins as a new person.
  await page.getByLabel('I am sure').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is deleted');
  await page.goto('/you');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not open yet');
  expect(errors).toEqual([]);
});
