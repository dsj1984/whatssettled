import { expect, it } from 'vitest';
import { placeOfCode } from './fields.ts';
import { narrowedByTitle } from './parts-by-title.ts';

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

it('leaves a title that says no more than the field', () => {
  expect(partOf('3304', 'Big-Fish-Little-Pond Effect')).toBe('education');
  expect(partOf('3106', 'Do police officers in schools reduce crime?')).toMatch(/^physics\//);
});

it('tells crime from the courts', () => {
  expect(partOf('3308', 'Do body cameras make police use less force?')).toBe(
    'law-and-politics/crime',
  );
  expect(partOf('3308', 'How can family courts listen to children?')).toBe('law-and-politics/law');
});
