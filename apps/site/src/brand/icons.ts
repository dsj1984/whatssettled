import sharp from 'sharp';
import { FAVICON, FULL_ICON, GRID, INK, PAPER, PLAIN_ICON, ROUNDED_ICON } from './mark.ts';

const SVG_DPI = 72;

function png(svg: string, size: number): Promise<Buffer> {
  return sharp(Buffer.from(svg), { density: (SVG_DPI * size) / GRID })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** An .ico file is a short directory followed by the pictures, which may be PNG. */
export function ico(pictures: { size: number; data: Buffer }[]): Buffer {
  const HEADER = 6;
  const ENTRY = 16;
  const directory = Buffer.alloc(HEADER + ENTRY * pictures.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(pictures.length, 4);
  let offset = directory.length;
  for (const [i, { size, data }] of pictures.entries()) {
    const at = HEADER + ENTRY * i;
    directory.writeUInt8(size, at);
    directory.writeUInt8(size, at + 1);
    directory.writeUInt16LE(1, at + 4);
    directory.writeUInt16LE(32, at + 6);
    directory.writeUInt32LE(data.length, at + 8);
    directory.writeUInt32LE(offset, at + 12);
    offset += data.length;
  }
  return Buffer.concat([directory, ...pictures.map(({ data }) => data)]);
}

const MANIFEST = {
  name: 'What’s Settled',
  short_name: 'What’s Settled',
  start_url: '/',
  display: 'browser',
  background_color: PAPER,
  theme_color: INK,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

/** Every icon file in public/, by name. */
export async function drawIcons(): Promise<Map<string, Buffer>> {
  const small = await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: await png(PLAIN_ICON, size) })),
  );
  return new Map([
    ['favicon.svg', Buffer.from(FAVICON)],
    ['favicon.ico', ico(small)],
    ['apple-touch-icon.png', await png(FULL_ICON, 180)],
    ['icon-192.png', await png(ROUNDED_ICON, 192)],
    ['icon-512.png', await png(ROUNDED_ICON, 512)],
    ['icon-maskable-512.png', await png(FULL_ICON, 512)],
    ['site.webmanifest', Buffer.from(`${JSON.stringify(MANIFEST, null, 2)}\n`)],
  ]);
}
