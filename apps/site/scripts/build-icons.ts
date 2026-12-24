import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { drawIcons } from '../src/brand/icons.ts';

// Redraws the icon files in public/. Run it after a change to src/brand/ and
// commit the result.

const directory = new URL('../public/', import.meta.url);
for (const [name, data] of await drawIcons()) {
  await writeFile(fileURLToPath(new URL(name, directory)), data);
  console.log(`${name}: ${data.length} bytes`);
}
