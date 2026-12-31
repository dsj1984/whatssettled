import { describe, expect, it } from 'vitest';
import { adviceIn, asksWhatToTake, medicalProblems } from './medical.ts';

const field = (id: string, parent_id: string | null, openalex_id: string | null) => ({
  id,
  parent_id,
  openalex_id,
  name: id,
  scheme_code: null,
  tier: 'empirical' as const,
});

describe('medicalProblems', () => {
  it('goes by any field of a problem, and by what the field is part of', () => {
    const found = medicalProblems({
      problems: [],
      fields: [
        field('medicine', null, 'fields/27'),
        field('medicine/oncology', 'medicine', 'subfields/2730'),
        field('psychology', null, 'fields/32'),
        field('psychology/clinical-psychology', 'psychology', 'subfields/3203'),
        field('psychology/social-psychology', 'psychology', 'subfields/3207'),
        field('mathematics', null, null),
        field('environment/toxicology', 'environment', 'subfields/2307'),
        field('neuroscience', null, 'fields/28'),
        field('neuroscience/sensory-systems', 'neuroscience', 'subfields/2809'),
      ],
      problem_fields: [
        { problem_id: 'P1', field_id: 'medicine/oncology' },
        { problem_id: 'P2', field_id: 'psychology/clinical-psychology' },
        { problem_id: 'P3', field_id: 'psychology/social-psychology' },
        { problem_id: 'P4', field_id: 'mathematics' },
        { problem_id: 'P5', field_id: 'mathematics' },
        { problem_id: 'P5', field_id: 'medicine' },
        { problem_id: 'P6', field_id: 'environment/toxicology' },
        { problem_id: 'P7', field_id: 'neuroscience/sensory-systems' },
      ],
    });
    expect([...found]).toEqual(['P1', 'P2', 'P5', 'P6', 'P7']);
  });
});

it('leaves out the mathematics of neurons, unless a problem is in medicine too', () => {
  const found = medicalProblems({
    problems: [],
    fields: [
      field('neuroscience', null, 'fields/28'),
      field('neuroscience/mathematical-neuroscience', 'neuroscience', null),
      field('neuroscience/sensory-systems', 'neuroscience', 'subfields/2809'),
    ],
    problem_fields: [
      { problem_id: 'P1', field_id: 'neuroscience/mathematical-neuroscience' },
      { problem_id: 'P2', field_id: 'neuroscience/mathematical-neuroscience' },
      { problem_id: 'P2', field_id: 'neuroscience/sensory-systems' },
    ],
  });
  expect([...found]).toEqual(['P2']);
});

it('goes by an illness in the title where the subject is people', () => {
  const problem = (id: string, title: string) => ({
    id,
    slug: id,
    title,
    lifecycle: 'active' as const,
    successor_id: null,
    featured_rank: null,
    created_at: '2026-12-31T00:00:00Z',
  });
  const found = medicalProblems({
    problems: [
      problem('P1', 'Genetic effects associated with neurodevelopmental disorders'),
      problem('P2', 'Moral typecasting: divergent perceptions of moral agents'),
      problem('P3', 'Why is inbreeding depression less strong in one snail?'),
    ],
    fields: [
      field('psychology', null, 'fields/32'),
      field('psychology/cognitive-neuroscience', 'psychology', 'subfields/2805'),
      field('zoology', null, null),
    ],
    problem_fields: [
      { problem_id: 'P1', field_id: 'psychology/cognitive-neuroscience' },
      { problem_id: 'P2', field_id: 'psychology/cognitive-neuroscience' },
      { problem_id: 'P3', field_id: 'zoology' },
    ],
  });
  expect([...found]).toEqual(['P1']);
});

describe('asksWhatToTake', () => {
  it.each([
    'High-dose vitamin C and the common cold',
    'Dosing of warfarin in older adults',
    'Aspirin 81 mg for the prevention of stroke',
    'Should pregnant women take iodine?',
    'Which patients should be given statins?',
    'How much water to drink during exercise',
  ])('refuses “%s”', (title) => {
    expect(asksWhatToTake(title)).toBe(true);
  });

  it.each([
    'Hydroxychloroquine in patients hospitalized with COVID-19',
    'Effect of a cash incentive on whether people take their medicine',
    'Which genes are linked to asthma?',
    'Oxygen therapy after a heart attack',
  ])('allows “%s”', (title) => {
    expect(asksWhatToTake(title)).toBe(false);
  });
});

describe('adviceIn', () => {
  it.each([
    'Adults with this condition should rest.',
    'Ask your doctor about it.',
    'The tablets are generally safe for children.',
    'Each person got 500 mg a day.',
    'What helps? If you have a fever, stay at home.',
  ])('finds it in “%s”', (text) => {
    expect(adviceIn(text)).not.toBeNull();
  });

  it.each([
    'Should adults with high blood pressure be offered this program?',
    'A 2015 study compared two groups of 400 adults and counted strokes.',
    'The question is whether the drug is safe for people with asthma.',
    'The question asks whether screening finds the illness earlier.',
  ])('finds none in “%s”', (text) => {
    expect(adviceIn(text)).toBeNull();
  });
});
