import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { drawIcons } from '../src/brand/icons.ts';
import { drawPatterns } from '../src/brand/patterns.ts';

// Redraws the icon files in public/ and the drawings of the areas. Run it after a change to src/brand/ and
// commit the result.

const folders = [
  ['../public/', await drawIcons()],
  ['../src/styles/patterns/', drawPatterns()],
] as const;
for (const [folder, files] of folders) {
  for (const [name, data] of files) {
    await writeFile(fileURLToPath(new URL(folder + name, import.meta.url)), data);
    console.log(`${name}: ${data.length} bytes`);
  }
}
