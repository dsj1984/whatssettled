import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { drawIcons, ico } from './icons.ts';

const committed = (name: string) =>
  readFile(new URL(`../../public/${name}`, import.meta.url)).catch(() => Buffer.alloc(0));
const icons = await drawIcons();

// Pictures are compared by size alone: their bytes may differ between machines.
it.each([...icons])('has an up-to-date %s, from `pnpm run icons`', async (name, drawn) => {
  const file = await committed(name);
  if (!name.endsWith('.png')) {
    if (name.endsWith('.ico')) expect(file.subarray(0, 8)).toEqual(drawn.subarray(0, 8));
    else expect(file.toString()).toBe(drawn.toString());
    return;
  }
  const { width, height } = await sharp(file).metadata();
  const expected = await sharp(drawn).metadata();
  expect({ width, height }).toEqual({ width: expected.width, height: expected.height });
});

it('names only icons that exist, at their real size', async () => {
  const manifest = JSON.parse(String(icons.get('site.webmanifest')));
  for (const { src, sizes } of manifest.icons) {
    const { width, height } = await sharp(icons.get(src.slice(1))).metadata();
    expect(`${width}x${height}`).toBe(sizes);
  }
});

it('puts each picture where the directory of the .ico says it is', () => {
  const pictures = [
    { size: 16, data: Buffer.from('first') },
    { size: 32, data: Buffer.from('second one') },
  ];
  const file = ico(pictures);
  for (const [i, { size, data }] of pictures.entries()) {
    const entry = file.subarray(6 + 16 * i);
    const offset = entry.readUInt32LE(12);
    expect(entry.readUInt8(0)).toBe(size);
    expect(file.subarray(offset, offset + entry.readUInt32LE(8))).toEqual(data);
  }
});
