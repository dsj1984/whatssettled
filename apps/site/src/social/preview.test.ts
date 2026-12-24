import sharp from 'sharp';
import { expect, it } from 'vitest';
import { buildSample, SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { indexDataset } from '../lib/dataset.ts';
import { PREVIEW_SIZE } from './paths.ts';
import { drawPreview, problemPreview, SITE_PREVIEW } from './preview.ts';

const index = indexDataset(buildSample(), { asOf: SAMPLE_AS_OF, sample: true });

it('says what a problem asks and leaves out its status, which may change', () => {
  const previews = index.data.problems.map((problem) => problemPreview(index, problem));
  const headlines = [...index.status.values()].map((status) => status.headline_text);
  for (const { title, line } of previews) {
    expect(title).not.toBe('');
    expect(headlines).not.toContain(line);
  }
});

it.each([
  ['the default', SITE_PREVIEW],
  ['signs that are markup', { title: 'Is a < b & c > d?', line: '<span>' }],
  ['no second line', { title: 'Goldbach', line: '' }],
  [
    'long text',
    { title: 'Erdős and ℤ '.repeat(12), line: 'A long question about it. '.repeat(12) },
  ],
])('draws %s at the size that networks expect', async (_, preview) => {
  const { width, height, format } = await sharp(await drawPreview(preview)).metadata();
  expect({ width, height, format }).toEqual({ ...PREVIEW_SIZE, format: 'png' });
});

it('refuses text that would run off the picture', async () => {
  await expect(drawPreview({ title: 'word '.repeat(400), line: '' })).rejects.toThrow('too long');
});
