import type {
  AssertionInput,
  ClaimInput,
  EvidenceInput,
  ReviewInput,
} from '@whatssettled/adapter-kit';
import { compareText } from '@whatssettled/core';
import type { Entry } from '../resolve/entries.ts';
import type { ClaimLink } from './curation.ts';

/** One source's account of a claim. */
export interface Member {
  readonly ref: string;
  readonly entry: Entry;
  readonly claim: ClaimInput & {
    /** Identifiers the source gives the claim itself, such as `palomar:PALOMAR-...`. */
    readonly identifiers: readonly string[];
  };
  readonly evidence: readonly EvidenceInput[];
  readonly assertions: readonly AssertionInput[];
  readonly reviews: readonly ReviewInput[];
}

/** A claim with everything that every source says about it. */
export interface ClaimGroup {
  /** The claim as `{source}:{entry}#{key}`, which is what its ID is issued for. */
  readonly ref: string;
  readonly key: string;
  readonly root: Member;
  /** The root first. */
  readonly members: readonly Member[];
  readonly about: ClaimInput['about'];
  /** What `curation/claims.yaml` says about the claim itself. */
  readonly curated: ClaimLink | null;
}

export interface GroupedClaims {
  readonly groups: readonly ClaimGroup[];
  /** Members and curated links that name a claim nobody makes. */
  readonly unknown: readonly string[];
}

function membersOf(entry: Entry): Member[] {
  const { claims, evidence, assertions, reviews, refs } = entry.facts;
  return claims.map((claim) => {
    const isAbout = (each: { claim_key: string }) => each.claim_key === claim.key;
    // An identifier of the entry belongs to its claim only when there is one.
    const own = claims.length === 1 ? refs.filter((ref) => ref.relation === 'same') : [];
    return {
      ref: `${entry.id}#${claim.key}`,
      entry,
      claim: { ...claim, identifiers: own.map((ref) => `${ref.scheme}:${ref.value}`) },
      evidence: evidence.filter(isAbout),
      assertions: assertions.filter(isAbout),
      reviews: reviews.filter(isAbout),
    };
  });
}

/** The key of the claim of the paper that a record's ID stands for. */
const PAPER = 'paper';
const paperRef = ({ entry }: Member) => `paper:${entry.record.native_id}`;

/**
 * One claim for each paper, however many sources list it. The one that already has an
 * ID stays the one, because that ID was published.
 */
function claimsOfPapers(
  members: readonly Member[],
  hasId: (ref: string) => boolean,
): Map<string, Member> {
  const papers = new Map<string, Member>();
  for (const member of members) {
    if (member.claim.key !== PAPER || member.claim.same_as !== null) continue;
    const known = papers.get(paperRef(member));
    if (!known || (hasId(member.ref) && !hasId(known.ref))) papers.set(paperRef(member), member);
  }
  return papers;
}

/** Brings together what different sources say about one claim. */
export function groupClaims(
  entries: readonly Entry[],
  curated: readonly ClaimLink[],
  hasId: (ref: string) => boolean,
): GroupedClaims {
  const members = new Map(entries.flatMap(membersOf).map((member) => [member.ref, member]));
  const papers = claimsOfPapers([...members.values()], hasId);
  const linkOf = new Map(curated.map((link) => [link.claim, link]));
  const unknown = curated.flatMap((link) =>
    members.has(link.claim) ? [] : [`curation/claims.yaml names ${link.claim}`],
  );

  const rootOf = (start: Member): Member | null => {
    const seen = new Set<string>();
    let member = start;
    for (;;) {
      if (seen.has(member.ref)) throw new Error(`${start.ref} is the same as itself, in a circle`);
      seen.add(member.ref);
      const paper = member.claim.key === PAPER ? papers.get(paperRef(member)) : undefined;
      const target =
        member.claim.same_as ?? linkOf.get(member.ref)?.same_as ?? paper?.ref ?? member.ref;
      if (target === member.ref) return member;
      const next = members.get(target) ?? papers.get(target);
      if (!next) {
        unknown.push(`${member.ref} is the same as ${target}`);
        return null;
      }
      member = next;
    }
  };

  const byRoot = new Map<Member, Member[]>();
  for (const member of members.values()) {
    const root = rootOf(member);
    if (!root) continue;
    const others = byRoot.get(root) ?? [];
    byRoot.set(root, member === root ? [root, ...others] : [...others, member]);
  }
  const groups = [...byRoot].map(([root, all]) => ({
    ref: root.ref,
    key: root.claim.key,
    root,
    members: all,
    curated: linkOf.get(root.ref) ?? null,
    about: all.flatMap((member) => [
      ...(linkOf.get(member.ref)?.about ?? []),
      ...member.claim.about,
    ]),
  }));
  return { groups: groups.sort((a, b) => compareText(a.ref, b.ref)), unknown };
}
