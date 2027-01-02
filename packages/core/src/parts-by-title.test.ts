import { expect, it } from 'vitest';
import { placeOfCode } from './fields.ts';
import { alsoByTitle, narrowedByTitle } from './parts-by-title.ts';

function partOf(code: string, title: string): string | undefined {
  const place = placeOfCode(code);
  return place ? narrowedByTitle(place, title).rows.at(-1)?.id : undefined;
}

it.each([
  ['Do smaller classes improve reading?', 'schools-and-teachers'],
  ['Do smaller classes help students in special education?', 'special-needs'],
  ['Does homework improve how well children do at school?', 'teaching-methods'],
  ['Does teaching in small groups help children who struggle with reading or math?', 'tutoring'],
  ['Do phones and tablets in primary school classrooms improve math?', 'education-technology'],
  ['Teach number and operations (math for young children)', 'early-childhood'],
  ['Effect of The Expert Mathematician on math', 'math-and-science-teaching'],
  // The name of the program says "read", and the rating is about something else.
  ['Effect of READ 180 on finishing high school', 'behavior-and-attendance'],
  ['Effect of Dual Enrollment Programs on earning credits', 'college-and-careers'],
])('sorts "%s"', (title, part) => {
  expect(partOf('3304', title)).toBe(`education/${part}`);
});

it('has a part for a title that says no more than the field', () => {
  expect(partOf('3304', 'Big-Fish-Little-Pond Effect')).toBe('education/achievement');
  expect(partOf('3109', 'Do police officers in schools reduce crime?')).toMatch(/^physics\//);
});

it('tells crime from the courts', () => {
  expect(partOf('3308', 'Do body cameras make police use less force?')).toBe('criminology/crime');
  expect(partOf('3308', 'How can family courts listen to children?')).toBe('law-and-politics/law');
});

it.each([
  ['2312', 'How does hydropeaking affect riverbed stability?', 'hydrology/rivers'],
  ['2312', 'How can marine plans adapt to change?', 'oceanography'],
  [
    '2312',
    'What are the most effective indicators for environmental status?',
    'hydrology/water-use',
  ],
  ['3305', 'Is Nachtegal Rock, reported in 1861, really there?', 'history/phantom-islands'],
  ['3305', 'Has the Sahara grown since 1950?', 'urban-planning/geography'],
  ['3313', 'Do red light cameras reduce crashes?', 'transportation/road-safety'],
  ['3313', 'What makes people take the train?', 'transportation/travel'],
  ['3103', 'Solar neutrino problem', 'astronomy/stars'],
  ['2306', 'Is Greenland gaining ice?', 'climate/ice-and-sea-level'],
  [
    'own:research-on-research',
    'Do reviewers write better reviews after training?',
    'metascience/peer-review',
  ],
  [
    'own:research-on-research',
    'Do more people return a questionnaire when it is shorter?',
    'metascience/trials-and-surveys',
  ],
  [
    'own:research-on-research',
    'Do error prevention workflows reduce errors [in research]?',
    'metascience/reproducibility',
  ],
  ['2306', 'Would a long quiet spell of the Sun bring an ice age?', 'climate/warming'],
  ['2306', 'Climate risk: Food security', 'climate/climate-effects'],
  ['2306', 'Does charcoal mixed into soil store more carbon there?', 'climate/climate-action'],
])('finds a part for a title of %s: "%s"', (code, title, id) => {
  expect(partOf(code, title)).toBe(id);
});

function addedTo(code: string, title: string): (string | undefined)[] {
  const place = placeOfCode(code);
  return place ? alsoByTitle([place], title).map(({ rows }) => rows.at(-1)?.id) : [];
}

it.each([
  ['1104', 'Is a third of marine fish stocks overfished?', ['zoology/fisheries']],
  ['1409', 'Do museum exhibitions bring visitors back?', ['art-history/museums']],
  [
    '2725',
    'Do apps help people take their HIV medicine?',
    ['medicine/health-informatics', 'immunology-and-microbiology/virology'],
  ],
  ['1211', 'Moral luck', ['arts-and-humanities/ethics']],
  [
    '1804',
    'Does p-hacking change what science as a whole concludes?',
    ['metascience/reproducibility'],
  ],
  // A study that repeats another is about the subject of both.
  ['3207', 'A preregistered replication of a study of trust', []],
  ['3313', 'Does building more roads end traffic jams?', ['urban-planning/cities']],
  // About the water of a whole region, and not about cities.
  ['2312', 'How much water do rural and urban areas need?', []],
  // A paper on the mind is in neuroscience too when its title names the brain.
  [
    'own:memory-and-perception',
    'Brain activity while people remember',
    ['neuroscience/cognitive-neuroscience'],
  ],
  ['1211', 'May you cause one death to save five people?', ['arts-and-humanities/ethics']],
  ['1211', 'Do we owe less to people who are far away?', ['arts-and-humanities/ethics']],
  ['1205', 'Did Plato write the Seventh Letter?', ['history/authorship']],
  ['own:manuscripts', 'Who wrote the Epistle to the Hebrews?', ['history/authorship']],
  ['own:manuscripts', 'Are the clay tablets of Glozel ancient?', ['history/doubtful-finds']],
  [
    '1603',
    'Which salt makes a sodium-ion battery last?',
    ['electrical-engineering/energy-storage'],
  ],
  ['1103', 'Do seabirds follow fishing boats?', ['zoology/fisheries', 'zoology/birds']],
  [
    '2802',
    'Does stress early in life harm the memory of rats and mice?',
    ['neuroscience/developmental-neuroscience'],
  ],
  [
    '2738',
    'Does music therapy help people with depression?',
    ['medicine/complementary-and-alternative-medicine'],
  ],
  ['2406', 'Why does the liver recover from some viruses?', ['medicine/hepatology']],
  ['3107', 'Raman effect', ['chemistry/spectroscopy']],
  [
    'own:measurement',
    'Do laboratories agree on the radioactivity of drinking water?',
    ['chemistry/analytical-chemistry'],
  ],
  [
    '1602',
    'Why do different instruments disagree on the size of a few steroid ions?',
    ['physics/measurement'],
  ],
  ['1606', 'Dissipative structures', ['physics/statistical-and-nonlinear-physics']],
  ['3103', 'Origin of merging black holes', ['astronomy/gravitational-waves']],
  [
    '1910',
    'Is there more ambient marine noise than there was?',
    ['fluids-and-acoustics/acoustics'],
  ],
  [
    '2105',
    'How toxic is the lead in perovskite solar cells?',
    ['semiconductors-and-nanotechnology/semiconductors'],
  ],
  ['2705', 'Does a pacemaker prevent fainting?', ['biomedical-engineering/medical-engineering']],
  ['1702', 'How can we prevent system prompts from being leaked?', ['cybersecurity/cyber-threats']],
])('adds the subject that a title names, to %s: "%s"', (code, title, ids) => {
  expect(addedTo(code, title)).toEqual(ids);
});

it.each([
  ['2705', 'Do robots make surgery on the heart safer?', ['robotics']],
  ['3304', 'Does ChatGPT help students learn?', ['artificial-intelligence/ai-in-society']],
  ['3203', 'Does virtual reality calm a fear of heights?', ['human-computer-interaction']],
  [
    '1408',
    'Do companies with agile supply chains perform better?',
    ['decision-sciences/management-science-and-operations-research'],
  ],
  ['1710', 'The role of comments in software readability', ['software/software-engineering']],
])('adds a subject of computing or of decisions, to %s: "%s"', (code, title, ids) => {
  expect(addedTo(code, title)).toEqual(ids);
});

it.each([
  ['own:chemical-hazards', 'Can radon cause cancer in people?', ['physics/radiation']],
  [
    '2210',
    'How do jets of fluid that hit a wall carry heat away?',
    ['fluids-and-acoustics/fluid-flow'],
  ],
  [
    'own:measurement',
    'Can computer models predict how a metal part will tear?',
    ['computer-science/computational-science', 'engineering/computational-mechanics'],
  ],
])('adds radiation, moving fluids or computer models, to %s: "%s"', (code, title, ids) => {
  expect(addedTo(code, title)).toEqual(ids);
});

it('leaves other meanings of AI alone, and pages on what a program computed', () => {
  expect(addedTo('1204', 'Where was the city of Ai?')).toEqual([]);
  expect(addedTo('own:games', 'Does ChatGPT play chess well?')).toEqual([]);
});

it('adds nothing where the word means something else, or the page has another tier', () => {
  expect(addedTo('2104', 'Do plants need rules about emergency diesel generators?')).toEqual([]);
  expect(addedTo('2716', 'Does the gene KRT14 cause a skin disease?')).toEqual([]);
  // Ethics argues, and this was an experiment.
  expect(addedTo('3205', 'Emotion and moral judgment')).toEqual([]);
  expect(addedTo('1603', 'What makes a fuel cell age?')).toEqual([]);
  // A fruit bat is no fruit, and a liver fluke is a worm.
  expect(addedTo('2303', 'Where do fruit bats sleep?')).toEqual(['zoology/species']);
  expect(addedTo('2725', 'How do liver flukes spread?')).toEqual([]);
  expect(addedTo('own:manuscripts', 'Did the Essenes grant privileges to Austria?')).toEqual([]);
  expect(addedTo('own:manuscripts', 'Did Clement write of a secret Gospel of Mark?')).toEqual([]);
});
