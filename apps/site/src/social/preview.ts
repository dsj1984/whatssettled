import { fileURLToPath } from 'node:url';
import type { Problem } from '@whatssettled/core';
import sharp, { type CreateRaw } from 'sharp';
import { BLOCK, GRID, HOOK, INK, PAPER } from '../brand/mark.ts';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { questionOf } from '../lib/problem-page.ts';
import { inlineToText } from '../lib/text.ts';
import { PREVIEW_SIZE } from './paths.ts';

// The picture that chat apps and social networks show beside a link. They keep
// it for weeks, so it says what a problem asks and never what its status is.

export interface Preview {
  title: string;
  line: string;
}

export const SITE_PREVIEW: Preview = {
  title: 'What has been proved, what has only been claimed, and who checked.',
  line: 'One page for each problem in mathematics, in plain words.',
};

export function problemPreview(index: SiteIndex, problem: Problem): Preview {
  const question = questionOf(index, problem.id);
  if (question) return { title: problem.title, line: inlineToText(question) };
  const fields = (index.fieldsByProblem.get(problem.id) ?? [])
    .map((f) => must(index.fields, f.field_id).name)
    .join(', ');
  return { title: problem.title, line: fields };
}

const MARGIN = 80;
const PANEL = 270;
const TEXT_WIDTH = PREVIEW_SIZE.width - PANEL - MARGIN - 60;
const TEXT_TOP = 160;
const TEXT_BOTTOM = 570;
const GAP = 44;
const INK_2 = '#51606e';

const font = (file: string) => fileURLToPath(new URL(`fonts/${file}`, import.meta.url));
const TITLE = { font: 'STIX Two Text Semi-Bold', fontfile: font('stix-two-text-600.ttf') };
const BODY = {
  font: 'Atkinson Hyperlegible Next',
  fontfile: font('atkinson-hyperlegible-next-400.ttf'),
};

const MARK_HEIGHT = 560;

/** The name of the site at the top, and its mark on a panel to the right. */
const FRAME = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${PREVIEW_SIZE.width}" height="${PREVIEW_SIZE.height}">
  <rect width="100%" height="100%" fill="${PAPER}"/>
  <rect x="${PREVIEW_SIZE.width - PANEL}" width="${PANEL}" height="100%" fill="${INK}"/>
  <g transform="translate(${PREVIEW_SIZE.width - PANEL / 2 - MARK_HEIGHT / 2} ${(PREVIEW_SIZE.height - MARK_HEIGHT) / 2}) scale(${MARK_HEIGHT / GRID})">
    <path d="${HOOK}${BLOCK}" fill="${PAPER}"/>
  </g>
</svg>`,
);

function escapeMarkup(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

async function drawText(
  text: string,
  style: { font: string; fontfile: string },
  size: number,
  color: string,
): Promise<{ input: Buffer; raw: CreateRaw; height: number }> {
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${color}">${escapeMarkup(text)}</span>`,
      font: `${style.font} ${size}`,
      fontfile: style.fontfile,
      width: TEXT_WIDTH,
      // At 72 dots per inch a point is a pixel.
      dpi: 72,
      rgba: true,
      wrap: 'word-char',
    },
  })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  return { input: data, raw: { width, height, channels }, height };
}

/** The same on every picture, so it is drawn once. */
let background: Promise<Buffer> | undefined;

async function drawBackground(): Promise<Buffer> {
  const brand = await drawText('What’s Settled', TITLE, 38, INK);
  return sharp(FRAME)
    .composite([{ ...brand, left: MARGIN, top: 72 }])
    .png()
    .toBuffer();
}

/** Draws at the largest size at which everything fits. */
export async function drawPreview({ title, line }: Preview): Promise<Buffer> {
  for (const size of [80, 68, 56, 46, 38]) {
    const heading = await drawText(title, TITLE, size, INK);
    const body = line ? await drawText(line, BODY, Math.min(40, size * 0.7), INK_2) : null;
    const height = heading.height + (body ? GAP + body.height : 0);
    if (height > TEXT_BOTTOM - TEXT_TOP) continue;
    background ??= drawBackground();
    return sharp(await background)
      .composite([
        { ...heading, left: MARGIN, top: TEXT_TOP },
        ...(body ? [{ ...body, left: MARGIN, top: TEXT_TOP + heading.height + GAP }] : []),
      ])
      .png({ palette: true, colours: 32 })
      .toBuffer();
  }
  throw new Error(`The text of a social preview is too long: ${title}`);
}
