import { type Claim, FOUND, type Statement, verdictOf } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import { papersOf } from './papers.ts';
import { headlineText } from './settled-answer.ts';
import { actorName, buildCell, headlineOf, isOpen, partyOf, publicEvidence } from './status.ts';
import { formatDate, type Rich, type RichPart } from './text.ts';

/** "proof" or "disproof", from what the claim says about this statement. */
export function resultWord(index: SiteIndex, claimId: string, statementId: string): string {
  const link = (index.statementsByClaim.get(claimId) ?? []).find(
    (l) => l.statement_id === statementId,
  );
  return link?.effect === 'disproves' ? 'disproof' : 'proof';
}

function onDate(assertedAt: string | null, observedAt: string): string {
  return assertedAt ? ` on ${formatDate(assertedAt)}` : `, seen on ${formatDate(observedAt)}`;
}

/** "OpenAI published a proof", with a verb that fits what the source says they did. */
function openingWords(index: SiteIndex, claim: Claim, noun: string): RichPart[] {
  const party = partyOf(index, claim.id);
  const evidence = publicEvidence(index, claim.id);
  const formal = evidence.includes('code') ? `Lean ${noun}` : noun;
  const link = (text: string): RichPart => ({ text, href: claim.source_url });
  switch (party?.role) {
    case 'claimant':
      return [`${party.names} `, link(`${evidence.length > 0 ? 'published' : 'claims'} a ${noun}`)];
    case 'formalizer':
      return [`${party.names} `, link(`wrote a ${formal}`)];
    case 'submitter':
      return [`${party.names} `, link(`submitted a ${formal}`)];
    default:
      return [link(`A ${noun} was ${evidence.length > 0 ? 'published' : 'claimed'}`)];
  }
}

/** Who claimed it, who checked it and what is missing, each with its link. */
export function claimSentences(index: SiteIndex, claim: Claim, statement: Statement): Rich {
  const noun = resultWord(index, claim.id, statement.id);
  const parts: RichPart[] = [
    ...openingWords(index, claim, noun),
    claim.claimed_at ? ` on ${formatDate(claim.claimed_at)}. ` : '. ',
  ];

  const replicated = buildCell(index, claim.id, 'replicated');
  const checked = buildCell(index, claim.id, 'machine_checked');
  const others = [replicated, checked].filter((cell) => cell.mark === 'other' && cell.lead);
  const outside = others.find((cell) => cell.lead?.value === 'passed') ?? others[0];
  const failed = [replicated, checked].find((cell) => cell.mark === 'problem' && cell.lead);
  if (failed?.lead) {
    parts.push(
      `${actorName(index, failed.lead.actor_id)} `,
      { text: 'reported a failed check', href: failed.lead.source_url },
      `${onDate(failed.lead.asserted_at, failed.lead.observed_at)}. `,
    );
  } else if (outside?.lead) {
    parts.push(
      `${actorName(index, outside.lead.actor_id)} `,
      {
        text:
          outside.lead.value === 'partial'
            ? 'checked part of it by computer'
            : outside === replicated
              ? 're-checked it by computer'
              : 'checked it by computer',
        href: outside.lead.source_url,
      },
      `${onDate(outside.lead.asserted_at, outside.lead.observed_at)}. `,
    );
  } else if (checked.lead) {
    parts.push('Only the authors’ own ', {
      text: 'computer check',
      href: checked.lead.source_url,
    });
    parts.push(' is on record. ');
  }

  const dispute = buildCell(index, claim.id, 'refuted');
  if (dispute.mark === 'problem' && dispute.lead) {
    parts.push(
      'The claim ',
      {
        text: dispute.lead.value === 'refuted' ? 'has been refuted' : 'is disputed',
        href: dispute.lead.source_url,
      },
      '. ',
    );
  }

  const accepted = buildCell(index, claim.id, 'community_accepted');
  const read = buildCell(index, claim.id, 'human_reviewed');
  if (accepted.mark === 'other' && accepted.lead) {
    parts.push(
      `${actorName(index, accepted.lead.actor_id)} `,
      { text: 'accepted it', href: accepted.lead.source_url },
      `${onDate(accepted.lead.asserted_at, accepted.lead.observed_at)}.`,
    );
  } else if (read.mark === 'other' && read.lead) {
    parts.push(
      `${actorName(index, read.lead.actor_id)} `,
      { text: 'read it', href: read.lead.source_url },
      ' and reported no issue.',
    );
  } else if (read.mark === 'problem' && read.lead) {
    parts.push(
      `${actorName(index, read.lead.actor_id)} read it and `,
      { text: 'reported an issue', href: read.lead.source_url },
      '.',
    );
  } else if (read.mark === 'none') {
    parts.push('We have found no named expert review.');
  }
  return parts;
}

/** One statement in the two columns at the top of a problem page. */
export function overviewSentence(index: SiteIndex, statement: Statement): Rich {
  const status = headlineOf(index, statement);
  const links = index.claimLinksByStatement.get(statement.id) ?? [];
  if (status.best_claim_id && !isOpen(status.headline_rule)) {
    const best = must(index.claims, status.best_claim_id);
    const others = links
      .filter((l) => l.effect !== 'partial' && l.claim_id !== best.id)
      .map((l) => must(index.evaluated, l.claim_id))
      .filter((c) => c.state === 'live');
    const sentences = claimSentences(index, best, statement);
    if (status.headline_rule === 'H1') {
      const rival = others.find(
        (c) =>
          c.level >= 3 &&
          resultWord(index, c.id, statement.id) !== resultWord(index, best.id, statement.id),
      );
      const answer = rival ? claimSentences(index, must(index.claims, rival.id), statement) : [];
      return [`${status.headline_text} `, ...sentences, ' ', ...answer];
    }
    return others.length > 0 ? [...sentences, ' Other claims are listed below.'] : sentences;
  }

  const partial = links.find((l) => l.effect === 'partial');
  if (status.headline_rule === 'H12' && partial) {
    const claim = must(index.claims, partial.claim_id);
    const who = partyOf(index, claim.id)?.names;
    return [
      who ? `${who} ` : '',
      {
        text: who ? 'claims partial results' : 'Partial results are claimed',
        href: claim.source_url,
      },
      ', which do not settle it.',
    ];
  }

  if (status.headline_rule === 'H15') {
    const found = papersOf(index, statement.problem_id).find(
      ({ paper, link }) =>
        !paper.withdrawn && !link.conditional && link.statement_ids_json.includes(statement.id),
    );
    if (found) {
      return [
        'Open. ',
        { text: FOUND[found.paper.kind], href: found.paper.url },
        '. We know of no check of it.',
      ];
    }
  }

  const headline = headlineText(index, statement);
  // The link goes to a source that says what the headline says.
  const own = (index.positionsByStatement.get(statement.id) ?? []).filter(
    (p) => p.derived_from_position === null,
  );
  const verdict =
    { H10: 'settled', H16: 'settled', H14: 'claimed' }[status.headline_rule] ?? 'open';
  const independent = own.find((p) => verdictOf(p.value) === verdict) ?? own[0];
  if (!independent) return [headline];
  const source = must(index.sources, independent.source_id);
  return [`${headline} `, { text: `Source: ${source.name}`, href: independent.source_url }, '.'];
}
