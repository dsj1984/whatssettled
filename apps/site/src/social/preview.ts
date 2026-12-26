import { fileURLToPath } from 'node:url';
import type { Problem } from '@whatssettled/core';
import sharp, { type CreateRaw } from 'sharp';
import { DARK, drawMark, drawPlainMark, GRID, INK, PAPER } from '../brand/mark.ts';
import type { AreaSlug } from '../lib/area-names.ts';
import { areaOf } from '../lib/areas.ts';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { INTRO, INTRO_LINE } from '../lib/intro.ts';
import { questionOf } from '../lib/problem-page.ts';
import { inlineToText } from '../lib/text.ts';
import { PREVIEW_SIZE } from './paths.ts';

// The picture that chat apps and social networks show beside a link. They keep
// it for weeks, so it says what a problem asks and never what its status is.

export interface Preview {
  title: string;
  line: string;
  /** Colors the panel. The color of the site when there is none. */
  area?: AreaSlug | undefined;
}

export const SITE_PREVIEW: Preview = {
  title: INTRO,
  line: INTRO_LINE,
};

export function problemPreview(index: SiteIndex, problem: Problem): Preview {
  const question = questionOf(index, problem.id);
  const own = index.fieldsByProblem.get(problem.id) ?? [];
  const area = areaOf(own[0]?.field_id)?.slug;
  if (question) return { title: problem.title, line: inlineToText(question), area };
  const fields = own.map((f) => must(index.fields, f.field_id).name).join(', ');
  return { title: problem.title, line: fields, area };
}

const MARGIN = 80;
const PANEL = 270;
const TEXT_WIDTH = PREVIEW_SIZE.width - PANEL - MARGIN - 60;
const TEXT_TOP = 160;
const TEXT_BOTTOM = 570;
const GAP = 44;
const INK_2 = '#474d59';
/** `--area-ink` of the light theme in global.css. */
const AREA_COLORS: Record<AreaSlug, string> = {
  math: '#1d2f96',
  physical: '#044e57',
  engineering: '#36414f',
  life: '#701a5b',
  society: '#743600',
  humanities: '#572d16',
};

const font = (file: string) => fileURLToPath(new URL(`fonts/${file}`, import.meta.url));
const TITLE = { font: 'Figtree Bold', fontfile: font('figtree-700.ttf') };
const BODY = { font: 'Figtree', fontfile: font('figtree-400.ttf') };

const MARK_HEIGHT = 230;

/** The name of the site at the top, and its mark on a panel to the right. */
const frame = (panel: string, mark: string) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PREVIEW_SIZE.width}" height="${PREVIEW_SIZE.height}">
  <rect width="100%" height="100%" fill="${PAPER}"/>
  <rect x="${PREVIEW_SIZE.width - PANEL}" width="${PANEL}" height="100%" fill="${panel}"/>
  <g transform="translate(${PREVIEW_SIZE.width - PANEL / 2 - MARK_HEIGHT / 2} ${(PREVIEW_SIZE.height - MARK_HEIGHT) / 2}) scale(${MARK_HEIGHT / GRID})">
    ${mark}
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

/** The same on every picture of an area, so each is drawn once. */
const backgrounds = new Map<string, Promise<Buffer>>();

async function drawBackground(panel: string, mark: string): Promise<Buffer> {
  const brand = await drawText('What’s Settled', TITLE, 38, INK);
  return sharp(frame(panel, mark))
    .composite([{ ...brand, left: MARGIN, top: 72 }])
    .png()
    .toBuffer();
}

/** Draws at the largest size at which everything fits. */
export async function drawPreview({ title, line, area }: Preview): Promise<Buffer> {
  const panel = area ? AREA_COLORS[area] : INK;
  const background =
    backgrounds.get(panel) ??
    drawBackground(panel, area ? drawPlainMark(PAPER) : drawMark(DARK, 'm'));
  backgrounds.set(panel, background);
  for (const size of [80, 68, 56, 46, 38]) {
    const heading = await drawText(title, TITLE, size, INK);
    const body = line ? await drawText(line, BODY, Math.min(40, size * 0.7), INK_2) : null;
    const height = heading.height + (body ? GAP + body.height : 0);
    if (height > TEXT_BOTTOM - TEXT_TOP) continue;
    return (
      sharp(await background)
        .composite([
          { ...heading, left: MARGIN, top: TEXT_TOP },
          ...(body ? [{ ...body, left: MARGIN, top: TEXT_TOP + heading.height + GAP }] : []),
        ])
        // The mark has its colors only on the picture of the site itself.
        .png({ palette: true, colours: area ? 32 : 256 })
        .toBuffer()
    );
  }
  throw new Error(`The text of a social preview is too long: ${title}`);
}
