import { doiOfEvidence } from '@whatssettled/adapter-kit';
import type { Entry } from '../resolve/entries.ts';
import type { Member } from './groups.ts';

/** What a publisher last said about a paper, as it is kept beside a link to that paper. */
export interface PaperNotice {
  readonly value: string;
  readonly on: string | null;
  readonly url: string;
}

/** The notices on record, by DOI. */
export function noticesByDoi(entries: readonly Entry[]): ReadonlyMap<string, PaperNotice> {
  const notices = new Map<string, PaperNotice>();
  for (const { facts } of entries) {
    const doi = facts.refs.find((ref) => ref.scheme === 'doi' && ref.relation === 'same')?.value;
    const said = facts.assertions.find(({ dimension }) => dimension === 'retracted');
    if (!doi || !said) continue;
    notices.set(doi, { value: said.value, on: said.asserted_at, url: said.source_url });
  }
  return notices;
}

/** Whether an entry says nothing but that a paper has a notice. */
export function isOnlyNotice({ facts }: Entry): boolean {
  return (
    facts.assertions.length > 0 &&
    facts.assertions.every(({ dimension }) => dimension === 'retracted')
  );
}

/**
 * Puts each notice beside the paper it is about, where that paper is evidence. What a
 * retracted paper found no longer counts for or against a claim.
 */
export function withNotices(
  member: Member,
  notices: ReadonlyMap<string, PaperNotice>,
): Pick<Member, 'evidence' | 'assertions'> {
  const retracted = new Set<string>();
  const evidence = member.evidence.map((item) => {
    const notice = notices.get(doiOfEvidence(item) ?? '');
    if (!notice) return item;
    if (notice.value === 'retracted') retracted.add(item.key);
    return { ...item, details_json: { ...item.details_json, notice: { ...notice } } };
  });
  const assertions = member.assertions.filter(
    ({ evidence_key: key }) => key === null || !retracted.has(key),
  );
  return { evidence, assertions };
}
