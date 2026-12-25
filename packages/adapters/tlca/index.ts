import { decodeEntities, defineAdapter, listedFacts, stripTags } from '@whatssettled/adapter-kit';
import { manifest } from './manifest.ts';

const HEAD =
  /<a\s+href="(opltlcasu\d+\.html)#[^"]*"[^>]*><span\s+class="cmbx-12">Problem # (\d+)\s*(?:\[(\w+)\])?<\/span>/;
/** Where an entry begins. */
const START = /(?=<a\s+href="opltlcasu\d+\.html#[^"]*"[^>]*><span\s+class="cmbx-12">Problem # )/;
const STATEMENT = /Statement\.\s*<\/span>(.*?)<\/span>/s;

/** Questions that can be answered with yes or no. The others ask for a method, or for more work. */
const YES_OR_NO = /^(?:Is|Are|Does|Do|Can)\b.*\?$/;

/**
 * Higher-order matching. Stirling, https://doi.org/10.2168/LMCS-5(3:2)2009, says that it
 * is decidable, and the list, last edited in 2014, does not say what is left of the question.
 */
const UNCLEAR = '21';

/** Formulas are pictures, with the formula in signs as their description. */
function textOf(html: string): string {
  const withFormulas = html.replace(/<img\b[^>]*?\balt="([^"]*)"[^>]*>/gs, (_, alt: string) =>
    alt.trim(),
  );
  return decodeEntities(stripTags(withFormulas))
    .replaceAll('ﬁ', 'fi')
    .replaceAll('ﬂ', 'fl')
    .replace(/\s+/g, ' ')
    .replace(/ \?$/, '?')
    .trim();
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return item.body.split(START).flatMap((part) => {
      const [, page, number, mark] = HEAD.exec(part) ?? [];
      if (!page || !number) return [];
      const statement = STATEMENT.exec(part)?.[1];
      if (!statement) throw new Error(`Problem ${number} has no statement`);
      if (mark !== undefined && mark !== 'SOLVED')
        throw new Error(`Problem ${number} is marked ${mark}`);
      return [
        {
          native_id: number,
          url: `${manifest.homeUrl}${page}`,
          title: textOf(statement),
          fields: { solved: mark !== undefined },
        },
      ];
    });
  },

  emit({ native_id, title, url, fields }) {
    if (!title || !YES_OR_NO.test(title) || native_id === UNCLEAR) return {};
    const solved = fields.solved === true;
    return listedFacts({
      key: `tlca:${native_id}`,
      title,
      names: [`TLCA Problem ${native_id}`],
      label: 'The question',
      question: null,
      subfield: 'msc:68',
      tier: 'formal',
      // Last edited in 2014, so its silence is not proof that nobody has an answer.
      value: solved ? 'solved_unspecified' : 'stated_open',
      word: solved ? 'SOLVED' : 'On the list, and not marked as solved',
      url,
      article: url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 24, maxChangePct: 10, maxGonePct: 5 },
});
