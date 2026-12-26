import { defineAdapter, htmlToText, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { QUESTIONS } from './names.ts';

const fieldsSchema = z.object({
  predictor: z.string().min(1),
  challenger: z.string().min(1),
  /** Such as "2002 to 2029". The end is missing for a bet that waits for an event. */
  years: z.string(),
  winner: z.enum(['predictor', 'challenger']).nullable(),
});

const NUMBER = /<p class="type">Bet (\d+)/;
const YEARS = /Duration .*?\(0(\d{4})-(?:0(\d{4})|\?+)\)/s;

/** One of the two sides: the badge of the winner stands right before the name, if anywhere. */
function sideOf(html: string, side: 'predictor' | 'challenger') {
  const [, badge, name = ''] =
    new RegExp(
      `(<img [^>]*alt="Winner!"[^>]*>)?\\s*<p class="${side}">\\w+<br />(.*?)</p>`,
      's',
    ).exec(html) ?? [];
  return { name: htmlToText(name), hasWon: badge !== undefined };
}

function betIn({ body, url }: RawItem) {
  const number = NUMBER.exec(body)?.[1];
  const [, from, to] = YEARS.exec(body) ?? [];
  if (!number || !from) throw new Error(`${url} shows no bet`);
  const predictor = sideOf(body, 'predictor');
  const challenger = sideOf(body, 'challenger');
  if (predictor.hasWon && challenger.hasWon) throw new Error(`${url} has two winners`);
  return {
    number,
    fields: {
      predictor: predictor.name,
      challenger: challenger.name,
      years: to ? `${from} to ${to}` : `${from}, with no end`,
      winner: predictor.hasWon ? 'predictor' : challenger.hasWon ? 'challenger' : null,
    },
  };
}

/** Bets on the future that two people made in public, each for a good cause. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { number, fields } = betIn(item);
    return [
      {
        native_id: number,
        url: `https://longbets.org/${number}/`,
        title: QUESTIONS[number]?.title ?? null,
        fields,
      },
    ];
  },

  emit(record) {
    const { predictor, challenger, years, winner } = fieldsSchema.parse(record.fields);
    const question = QUESTIONS[record.native_id];
    if (!question) throw new Error(`Bet ${record.native_id} has no question`);
    const isYes = (winner === 'predictor') !== (question.isReversed === true);
    const won = winner === 'predictor' ? predictor : challenger;
    return listedFacts({
      key: `long-bet:${record.native_id}`,
      title: question.title,
      label: 'The question',
      question:
        'Two people bet on this in public, for a good cause. The site Long Bets keeps the exact words of the bet and says who won.',
      subfield: 'own:forecasting',
      tier: 'empirical',
      value: winner ? 'solved_unspecified' : 'stated_open',
      word: winner ? `Won by ${won}` : 'Not decided yet',
      url: record.url,
      article: record.url,
      facts: [
        ...(winner
          ? [
              { name: 'The answer', value: isYes ? 'Yes' : 'No' },
              { name: 'Won by', value: won },
            ]
          : []),
        { name: 'Who made the prediction', value: predictor },
        { name: 'Who bet against it', value: challenger },
        { name: 'Years of the bet', value: years },
      ],
    });
  },

  shapeOf: (item) => [betIn(item).fields],
  guards: { minRecords: 40, maxChangePct: 20, maxGonePct: 5 },
});
