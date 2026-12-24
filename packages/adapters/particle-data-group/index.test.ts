import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';
import { readSymbol } from './symbols.ts';

const page = (name: string) => ({
  name,
  url: `https://pdglive.lbl.gov/ParticleGroup.action?init=0&node=${name.replace('.html', '')}`,
  // The lines of the particles, without the page around them.
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', `${name}.txt`), 'utf8'),
  context: {},
});
const items = ['BXXX005.html', 'BXXX012.html', 'BXXX045.html', 'MXXX050.html'].map(page);
const [nucleons] = items as [ReturnType<typeof page>];

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...nucleons, body: nucleons.body.replace('>****<', '>*****<') },
});

const records = items.flatMap((item) => readItem(adapter, item));
function factsOf(id: string) {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`There is no ${id}`);
  return emitFacts(adapter, record);
}

describe('particle-data-group', () => {
  it('reads the stars of a baryon in the words of the group', () => {
    expect(factsOf('S016')).toMatchObject({
      page: { title: 'Proton', key: 'particle:s016' },
      positions: [
        { value: 'confirmed', original_word: expect.stringMatching(/^\*{4} Existence is certain/) },
      ],
    });
    expect(factsOf('B185')).toMatchObject({
      page: { names: ['Pcc̅(4312)⁺', 'P_ccbar(4312)+'] },
      positions: [{ value: 'candidate', original_word: '* Evidence of existence is poor.' }],
    });
  });

  it('reads the dot of a meson, and the names it had before', () => {
    expect(factsOf('M208')).toMatchObject({
      page: { names: expect.arrayContaining(['Zb(10650)', 'X(10650)±']) },
      positions: [{ value: 'confirmed' }],
    });
    expect(factsOf('M250').positions[0]?.value).toBe('candidate');
  });

  it('leaves out lines that are no particle', () => {
    const ids = records.map((each) => each.native_id);
    for (const id of ['B128', 'S061', 'M300']) expect(ids).not.toContain(id);
  });

  it('stops at a group it does not know', () => {
    expect(() => readItem(adapter, { ...nucleons, name: 'BXXX099.html' })).toThrow('new group');
  });

  it('asks for each group once', async () => {
    const asked: string[] = [];
    const links = ['BXXX005', 'BXXX005', 'CDXX'].map(
      (id) => `ParticleGroup.action?init=0&amp;node=${id}`,
    );
    const http = {
      get: async (url: string) => {
        asked.push(url);
        return { status: 200, body: links.join(' '), etag: null };
      },
    };
    for await (const _ of adapter.fetch({ http, repoRoot: '', known: () => [], asked: () => [] }));
    expect(asked).toEqual(['https://pdglive.lbl.gov/', nucleons.url]);
  });
});

describe('symbols', () => {
  it.each([
    ['$\\mathit{f}_{{0}}{(1370)}$', 'f₀(1370)', 'f_0(1370)'],
    ['$\\mathit{J / \\psi}{(1S)}$', 'J/ψ(1S)', 'J/psi(1S)'],
    ['$\\mathit{\\Xi}_{{{cc}}}^{++}$', 'Ξcc⁺⁺', 'Xi_cc++'],
  ])('reads %s', (latex, text, ascii) => {
    expect(readSymbol(latex)).toEqual({ text, ascii });
  });

  it('takes nothing but a symbol, and stops at a command it does not know', () => {
    expect(readSymbol('Further States')).toBeNull();
    expect(() => readSymbol('$\\frac$')).toThrow('Unknown symbol');
  });
});
