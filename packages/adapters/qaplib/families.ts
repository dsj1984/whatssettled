/** What the problems of each family are about, by the letters that their names start with. */
export interface Family {
  /** The question, up to the name of the problem. */
  readonly title: (size: number) => string;
  readonly about: string;
}

const PLACES = 'Each of several things has to go to a place of its own.';
const generic = (about: string): Family => ({
  title: (size) => `What is the cheapest way to give ${size} things ${size} places`,
  about: `${PLACES} ${about}`,
});
const hospital: Family = {
  title: (size) => `What is the best place for each of ${size} rooms of a hospital`,
  about: 'People walk between some rooms more often than between others.',
};

export const FAMILIES: Readonly<Record<string, Family>> = {
  Bur: {
    title: (size) => `What is the fastest typewriter keyboard with ${size} keys`,
    about:
      'How long a typist needs from key to key was measured, and how often each pair of letters occurs was counted.',
  },
  Chr: generic('Here the things are linked like the branches of a tree.'),
  Els: hospital,
  Esc: {
    title: (size) => `What is the least extra hardware for a circuit with ${size} states`,
    about: 'The circuit has to test itself, which needs additional parts.',
  },
  Had: generic('Here the places lie on a grid.'),
  Kra: hospital,
  Lipa: generic('A program made these up so that the cheapest way is known from the start.'),
  Nug: generic('Here the places lie on a rectangular grid.'),
  Rou: generic('Here all distances and amounts are random numbers.'),
  Scr: generic('Here the places lie on a rectangular grid.'),
  Sko: generic('Here the places lie on a rectangular grid.'),
  Ste: {
    title: (size) => `What is the shortest wiring for ${size} parts of a computer`,
    about: 'The parts sit on a board, and some pairs need more wires than others.',
  },
  Tai: generic('Here the distances and amounts are random or follow a pattern.'),
  Tho: generic('Here the places lie on a rectangular grid.'),
  Wil: generic('Here the places lie on a rectangular grid.'),
};
