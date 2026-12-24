export const REPOSITORY = 'https://github.com/dsj1984/whatssettled';

/** Opens the error form with the page filled in. */
export function reportUrl(path: string): string {
  const url = new URL(`${REPOSITORY}/issues/new`);
  url.searchParams.set('template', 'error-report.yml');
  url.searchParams.set('page', `https://whatssettled.com${path}`);
  return url.href;
}
