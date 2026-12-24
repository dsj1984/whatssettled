import type { SiteIndex } from './dataset.ts';
import { headlineOf, isOpen } from './status.ts';
import type { Rich } from './text.ts';

interface Lookalike {
  /** Hidden once this statement stops being open or sources start to differ on it. */
  leanName: string;
  title: string;
  text: Rich;
}

const LOOKALIKES: readonly Lookalike[] = [
  {
    leanName: 'WeierstrassCurve.Affine.Rat.strongBSD',
    title: 'The full Birch and Swinnerton-Dyer formula',
    text: [
      'Every source we track says open, and they agree with the claimant. The December proof covers the counting part. OpenAI ',
      { text: 'says so itself', href: 'https://github.com/openai/math/blob/main/history.md' },
      '.',
    ],
  },
  {
    leanName: 'JacobianConjecture.jacobian_conjecture_two_variables',
    title: 'Jacobian conjecture',
    text: [
      'It is listed as false in general and as open for two variables. ',
      {
        text: 'Formal Conjectures',
        href: 'https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Wikipedia/JacobianConjecture.lean',
      },
      ' and ',
      {
        text: 'Left to Solve',
        href: 'https://lefttosolve.com/p/JacobianConjecture.jacobian_conjecture_two_variables',
      },
      ' agree on both. Headlines that mention only one half make it look like a conflict.',
    ],
  },
];

/** Written by hand, so each entry removes itself when the data no longer supports it. */
export function lookalikes(index: SiteIndex): Lookalike[] {
  return LOOKALIKES.filter(({ leanName }) => {
    const version = index.data.statement_versions.find((v) => v.lean_name === leanName);
    const statement = version && index.statements.get(version.statement_id);
    return (
      statement !== undefined &&
      isOpen(headlineOf(index, statement).headline_rule) &&
      !index.openDiscrepanciesByStatement.has(statement.id)
    );
  });
}
