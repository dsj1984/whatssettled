import type { StatusGroup } from './status-groups.ts';

/** What each status means, by its slug. Browsers load this together with the catalog. */
const STATUS_NOTES: Readonly<Record<string, string>> = {
  conflicting: 'Two checked claims with opposite results',
  disputed: 'Someone has raised a problem that is not resolved',
  accepted: 'A journal, academy or prize body has accepted it',
  'checked-and-read': 'Independent computer check and a named expert',
  'read-by-an-expert': 'No independent computer check on record',
  'independently-checked': 'No named expert review on record',
  'checked-by-its-authors': 'No outside check on record',
  'not-checked': 'The proof is public',
  'not-public': 'There is nothing to check yet',
  'settled-elsewhere': 'We hold no proof record',
  open: 'No live claim of a full proof',
  retracted: 'The publisher took the paper back',
  'mixed-results': 'Later checks differ, found only part of it, or had problems with the data',
  'not-found-again': 'Other people tried it and did not get the same result',
  'found-again': 'Other people tried it and got the same result',
  'no-outside-repeat': 'We know of no other people who tried it for themselves',
  'disputed-in-lists': 'Lists give different answers, or one of them calls it disputed',
  'listed-as-refuted': 'A list says it turned out to be wrong',
  'listed-as-confirmed': 'A list that specialists keep says so, and no list says otherwise',
  candidate: 'A list has it, and it is not confirmed yet',
  rated: 'A group of experts says how sure it is',
  broken: 'Somebody who tracks attacks lists a serious one',
  'quantum-breakable': 'Safe only until somebody has a large quantum computer',
  'agencies-differ': 'They do not give the same advice about using it',
  'agencies-agree': 'All that we track give the same advice',
  'no-serious-attack': 'That does not show that it is safe',
  'sources-differ': 'Sources are more than five years apart',
  'no-difference': 'Sources give the same dates, or only one gives any',
};

export function noteOf({ slug }: StatusGroup): string {
  const note = STATUS_NOTES[slug];
  if (!note) throw new Error(`STATUS_NOTES does not describe the status ${slug}`);
  return note;
}
