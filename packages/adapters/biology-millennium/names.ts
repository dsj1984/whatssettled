/**
 * The problems we read, by the name they have on the page. Its text is not free to copy, so the
 * titles and questions are in our own words. A problem that leaves the page loses its position,
 * and a new one gets no page until it is added here.
 *
 * Left out: the origin of life, which has a page from another list.
 */
export interface Entry {
  readonly find: string;
  readonly title: string;
  readonly question: string;
  readonly subfield: string;
}

const DESIGN = 'own:biological-design';

export const ENTRIES: Readonly<Record<string, Entry>> = {
  cryopreservation: {
    find: 'Cryopreservation',
    title: 'Freezing and reviving a mammal',
    question: 'Can a living mouse be frozen, stored and brought back to life in good health?',
    subfield: '1314',
  },
  'reverse-translation': {
    find: 'The reverse translatase',
    title: 'Turning a protein back into genetic code',
    question:
      'Cells read genes to build proteins. Can we make an enzyme that does the opposite, and writes the RNA or DNA for a protein it is given?',
    subfield: DESIGN,
  },
  rubisco: {
    find: 'Improve Rubisco',
    title: 'A better Rubisco',
    question:
      'Plants take carbon dioxide from the air with a slow enzyme that often grabs oxygen by mistake. Can we make one that is faster and more precise than any in nature?',
    subfield: DESIGN,
  },
  'four-letter-code': {
    find: 'The quadruplet cell',
    title: 'A cell with a four-letter genetic code',
    question:
      'All known life reads its genes three letters at a time. Can we make a living cell that reads them four at a time?',
    subfield: DESIGN,
  },
  'limb-regeneration': {
    find: 'Somatic limb regeneration',
    title: 'Regrowing a lost limb in a mammal',
    question: 'Salamanders can regrow a lost leg. Can an adult mouse be made to do the same?',
    subfield: '1309',
  },
  'gene-therapy-bacteria': {
    find: 'Bacterial production of gene therapies',
    title: 'Making gene therapies in bacteria',
    question:
      'Gene therapies are made in animal or human cells, which is slow and costly. Can bacteria make them instead?',
    subfield: DESIGN,
  },
  'programmable-proteases': {
    find: 'Programmable proteases',
    title: 'Enzymes that cut any chosen protein',
    question:
      'Can we make, on request, an enzyme that cuts one chosen protein sequence and leaves others alone?',
    subfield: DESIGN,
  },
  'cell-penetrating-binders': {
    find: 'Cell-penetrating protein binders',
    title: 'Designed proteins that work inside cells',
    question:
      'Designed proteins can stick to targets on the outside of a cell. Can we make ones that get inside and stick to their targets there?',
    subfield: DESIGN,
  },
  'protein-amplification': {
    find: 'Protein amplification chain reaction',
    title: 'Copying proteins the way we copy DNA',
    question:
      'A few strands of DNA can be copied into millions in a test tube. Can the same be done with any protein fragment?',
    subfield: DESIGN,
  },
  'five-prime-polymerases': {
    find: '5′ polymerases',
    title: 'Enzymes that build DNA in the other direction',
    question:
      'The enzymes that copy DNA and RNA all add letters at the same end of the strand. Can we make a full set that works from the other end?',
    subfield: DESIGN,
  },
  nitrogenases: {
    find: 'New nitrogenases',
    title: 'A new kind of enzyme for making fertilizer from air',
    question:
      'A single family of enzymes in nature turns nitrogen from the air into food for plants. Can we make one that is not related to it?',
    subfield: DESIGN,
  },
};
