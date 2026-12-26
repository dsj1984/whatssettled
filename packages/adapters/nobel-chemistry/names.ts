import type { NobelEntry } from '@whatssettled/adapter-kit';

/**
 * The prizes for a discovery or a theory, by year and first laureate. Claude wrote the
 * titles and questions on 2026-12-24. Prizes for methods and materials are left out, and so
 * are 1927 and 1928, whose structures were later found wrong. An entry in biochemistry has
 * no question, because the rules for medicine hold there and allow no text by an AI.
 */
export const LISTED_UNTIL = 2026;

export const ENTRIES: Readonly<Record<string, NobelEntry>> = {
  '1901-160': {
    title: 'Laws of chemical dynamics and osmotic pressure',
    question: 'What decides how fast a reaction runs, and how strongly a solution draws in water?',
    subfield: '1606',
  },
  '1903-162': {
    title: 'Electrolytic dissociation',
    question: 'Why do solutions of salt conduct electricity?',
    subfield: '1603',
  },
  '1904-163': {
    title: 'Noble gases',
    question: 'Are there elements in the air that react with almost nothing?',
    subfield: '1604',
  },
  '1906-165': {
    title: 'Isolation of fluorine',
    question: 'Can the most reactive element be obtained by itself?',
    subfield: '1604',
  },
  '1907-166': { title: 'Cell-free fermentation', subfield: '1303', also: ['2402'] },
  '1908-167': {
    title: 'Disintegration of the elements',
    question: 'Can one element turn into another by itself?',
    subfield: '1604',
  },
  '1909-168': {
    title: 'Catalysis and chemical equilibrium',
    question: 'How can a substance speed up a reaction without being used up?',
    subfield: '1606',
  },
  '1911-6': {
    title: 'Radium and polonium',
    question: 'Are there unknown radioactive elements in uranium ore?',
    subfield: '1604',
  },
  '1912-172': {
    title: 'Grignard reagent',
    question: 'Can magnesium help to join carbon atoms into larger molecules?',
    subfield: '1605',
  },
  '1913-174': {
    title: 'Linkage of atoms in molecules',
    question: 'How are atoms arranged around a metal atom in its compounds?',
    subfield: '1604',
  },
  '1918-177': {
    title: 'Synthesis of ammonia',
    question: 'Can ammonia be made from nitrogen in the air?',
    subfield: '1606',
  },
  '1920-178': {
    title: 'Thermochemistry',
    question: 'Can heat measurements alone tell which way a reaction runs?',
    subfield: '1606',
  },
  '1921-179': {
    title: 'Origin and nature of isotopes',
    question: 'Can atoms of one element have different masses?',
    subfield: '1604',
  },
  '1922-180': {
    title: 'Isotopes of elements that are not radioactive',
    question: 'Do ordinary elements also have isotopes?',
    subfield: '1604',
  },
  '1932-191': {
    title: 'Surface chemistry',
    question: 'How do molecules behave on a surface?',
    subfield: '1606',
  },
  '1934-192': {
    title: 'Heavy hydrogen',
    question: 'Does hydrogen have a heavier isotope?',
    subfield: '1604',
  },
  '1935-193': {
    title: 'New radioactive elements',
    question: 'Can ordinary elements be made radioactive?',
    subfield: '1604',
  },
  '1936-195': {
    title: 'Molecular structure from dipole moments and diffraction',
    question: 'How can the shape of a molecule be measured?',
    subfield: '1606',
  },
  '1944-202': {
    title: 'Fission of heavy nuclei',
    question: 'What happens when a neutron hits a uranium nucleus?',
    subfield: '1604',
  },
  '1946-204': { title: 'Enzymes can be crystallized', subfield: '1303' },
  '1949-209': {
    title: 'Substances at extremely low temperatures',
    question: 'Does the disorder in a perfect crystal vanish at absolute zero?',
    subfield: '1606',
  },
  '1950-210': {
    title: 'Diene synthesis',
    question: 'Can two simple molecules close into a ring of six carbon atoms in one step?',
    subfield: '1605',
  },
  '1951-212': {
    title: 'Transuranium elements',
    question: 'Are there elements heavier than uranium?',
    subfield: '1604',
  },
  '1953-216': {
    title: 'Macromolecular chemistry',
    question:
      'Are rubber and plastics made of very long molecules, or of small ones that clump together?',
    subfield: '1605',
  },
  '1954-217': {
    title: 'Nature of the chemical bond',
    question: 'What holds the atoms of a molecule together?',
    subfield: '1606',
  },
  '1956-219': {
    title: 'Mechanism of chemical reactions',
    question: 'What steps does a reaction such as burning go through?',
    subfield: '1606',
  },
  '1961-225': { title: 'Carbon dioxide assimilation in plants', subfield: '1303' },
  '1962-226': { title: 'Structures of globular proteins', subfield: '1303' },
  '1966-232': {
    title: 'Molecular orbitals',
    question: 'How do electrons spread over a whole molecule?',
    subfield: '1606',
  },
  '1967-233': {
    title: 'Extremely fast chemical reactions',
    question: 'Can reactions be followed that are over in far less than a thousandth of a second?',
    subfield: '1606',
  },
  '1968-236': {
    title: 'Reciprocal relations',
    question: 'Are flows of heat and of matter that drive each other linked by a law?',
    subfield: '1606',
  },
  '1969-237': {
    title: 'Conformation of molecules',
    question: 'Does the way a molecule folds in space change how it reacts?',
    subfield: '1605',
  },
  '1971-240': {
    title: 'Electronic structure of free radicals',
    question: 'What do short-lived pieces of molecules look like?',
    subfield: '1607',
  },
  '1972-241': {
    title: 'Biologically active conformation',
    subfield: '1303',
    also: ['1304'],
  },
  '1973-244': {
    title: 'Sandwich compounds',
    question: 'Can a metal atom sit between two flat rings of carbon?',
    subfield: '1604',
  },
  '1976-249': {
    title: 'Structure of boranes',
    question: 'How do boranes hold together with too few electrons for ordinary bonds?',
    subfield: '1604',
  },
  '1977-250': {
    title: 'Dissipative structures',
    question: 'Can order arise by itself in a system far from equilibrium?',
    subfield: '1606',
  },
  '1978-251': { title: 'Chemiosmotic theory', subfield: '1303', also: ['1304'] },
  '1981-257': {
    title: 'Course of chemical reactions',
    question: 'Can the outer electrons of molecules tell how they will react?',
    subfield: '1606',
  },
  '1983-260': {
    title: 'Electron transfer reactions in metal complexes',
    question: 'How do electrons jump from one metal ion to another?',
    subfield: '1604',
  },
  '1986-264': {
    title: 'Dynamics of chemical elementary processes',
    question: 'What happens when two single molecules meet and react?',
    subfield: '1606',
  },
  '1988-270': { title: 'Structure of a photosynthetic reaction centre', subfield: '1303' },
  '1989-273': { title: 'Catalytic properties of RNA', subfield: '1303' },
  '1992-277': {
    title: 'Theory of electron transfer',
    question: 'Why do some electron transfers get slower when more energy is set free?',
    subfield: '1606',
  },
  '1994-280': {
    title: 'Carbocation chemistry',
    question: 'Can positively charged carbon compounds be kept long enough to study them?',
    subfield: '1605',
  },
  '1995-281': {
    title: 'Formation and decomposition of ozone',
    question: 'Can gases that people release destroy ozone in the upper air?',
    subfield: '1606',
  },
  '1996-284': {
    title: 'Fullerenes',
    question: 'Can carbon atoms form closed, hollow cages?',
    subfield: '1604',
  },
  '1997-287': {
    title: 'Synthesis of adenosine triphosphate (ATP)',
    subfield: '1303',
    also: ['1304'],
  },
  '1997-289': { title: 'Ion-transporting enzyme', subfield: '1303', also: ['1304'] },
  '1999-292': {
    title: 'Transition states of chemical reactions',
    question: 'Can the moment be seen when a chemical bond breaks?',
    subfield: '1606',
  },
  '2000-729': {
    title: 'Conductive polymers',
    question: 'Can a plastic conduct electricity?',
    subfield: '1605',
  },
  '2003-769': { title: 'Water channels', subfield: '1303', also: ['1304'] },
  '2003-770': { title: 'Ion channels', subfield: '1303', also: ['1304'] },
  '2004-779': { title: 'Ubiquitin-mediated protein degradation', subfield: '1303' },
  '2006-806': { title: 'Molecular basis of eukaryotic transcription', subfield: '1312' },
  '2007-816': {
    title: 'Chemical processes on solid surfaces',
    question: 'How does a reaction run, step by step, on the surface of a catalyst?',
    subfield: '1606',
  },
  '2009-841': { title: 'Structure and function of the ribosome', subfield: '1312' },
  '2011-867': {
    title: 'Quasicrystals',
    question: 'Can the atoms of a solid be ordered in a pattern that never repeats?',
    subfield: '1604',
  },
  '2012-878': { title: 'G-protein-coupled receptors', subfield: '1303', also: ['1304'] },
  '2015-921': { title: 'DNA repair', subfield: '1312' },
  '2023-1029': {
    title: 'Quantum dots',
    question: 'Does the size of a tiny crystal change its color?',
    subfield: '1606',
  },
  '2026-1065': {
    title: 'Autocatalysis in asymmetric organic synthesis',
    question: 'Can a small excess of one mirror form of a molecule grow by itself?',
    subfield: '1605',
  },
};
