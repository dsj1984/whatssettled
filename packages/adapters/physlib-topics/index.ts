import { defineLeanLibrary } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

/** The parts that a reader of physics knows, with their class of the MSC. */
const PARTS: Readonly<Record<string, { name: string; subject: string }>> = {
  ClassicalMechanics: { name: 'classical mechanics', subject: '70' },
  CondensedMatter: { name: 'condensed matter', subject: '82' },
  Cosmology: { name: 'cosmology', subject: '83' },
  Electromagnetism: { name: 'electromagnetism', subject: '78' },
  FluidDynamics: { name: 'fluid dynamics', subject: '76' },
  Optics: { name: 'optics', subject: '78' },
  QuantumMechanics: { name: 'quantum mechanics', subject: '81' },
  Relativity: { name: 'relativity', subject: '83' },
  StatisticalMechanics: { name: 'statistical mechanics', subject: '82' },
  Thermodynamics: { name: 'thermodynamics', subject: '80' },
};

const partOf = (path: string) => {
  const [folder = ''] = path.split('/');
  return Object.hasOwn(PARTS, folder) ? PARTS[folder] : undefined;
};

/**
 * Physics written for the proof assistant Lean, with a page for each file and its results listed
 * there. Each result follows from the definitions of the library. Whether nature obeys those is
 * for experiments to say, so the pages are in the subjects of mathematical physics.
 */
export const adapter = defineLeanLibrary({
  manifest,
  parserVersion: '1',
  keyPrefix: 'physlib-topic',
  root: 'Physlib',
  isKept: (path) => partOf(path) !== undefined,
  prefix: 'msc:',
  subjectOf: (path) => partOf(path)?.subject ?? '00',
  // A heading such as "Rotations" says little without the part of physics.
  titleFor(heading, path) {
    const name = heading.replace(/^[A-Z]\. (?=\S)/, '');
    const part = partOf(path)?.name;
    return !part || name.toLowerCase().includes(part) ? name : `${name} (${part})`;
  },
  // Each of these lets Lean accept a result without a proof.
  unproved: /\b(?:sorry|admit|axiom)\b/,
  guards: { minRecords: 200, maxChangePct: 5, maxGonePct: 5 },
});
