import {
  defineManifest,
  type SourceManifest,
  type SourceManifestInput,
} from '@whatssettled/adapter-kit';

export type FeedManifest = Extract<SourceManifest, { kind: 'feed' }>;

type SourceFeed = Extract<SourceManifestInput, { kind: 'feed' }>['feed'];

interface Website {
  readonly id: string;
  readonly name: string;
  readonly homeUrl: string;
  /** A lab reports its own results. A mathematician reports what others found too. */
  readonly role: 'claimant' | 'reference';
  readonly feed: SourceFeed;
  readonly note?: string;
}

/**
 * Looked at and left out on 2026-12-24: Anthropic and Quanta Magazine, whose terms
 * do not allow programs to read their pages, and Math, Inc., whose sitemap has no dates.
 */
const WEBSITES: readonly Website[] = [
  {
    id: 'openai-news',
    name: 'OpenAI news',
    homeUrl: 'https://openai.com/news/',
    role: 'claimant',
    // Its terms do not clearly allow more than the feed, so the posts stay closed.
    feed: { protocol: 'rss', url: 'https://openai.com/news/rss.xml', openPosts: false },
    note: 'Only the titles and summaries in its public feed are read',
  },
  {
    id: 'deepmind-blog',
    name: 'Google DeepMind blog',
    homeUrl: 'https://deepmind.google/blog/',
    role: 'claimant',
    feed: {
      protocol: 'rss',
      url: 'https://deepmind.google/blog/rss.xml',
      openPosts: true,
      alsoHosts: ['blog.google'],
    },
  },
  {
    id: 'google-research-blog',
    name: 'Google Research blog',
    homeUrl: 'https://research.google/blog/',
    role: 'claimant',
    feed: { protocol: 'rss', url: 'https://research.google/blog/rss/', openPosts: true },
  },
  {
    id: 'harmonic-news',
    name: 'Harmonic news',
    homeUrl: 'https://www.harmonic.fun/news/',
    role: 'claimant',
    feed: {
      protocol: 'sitemap',
      url: 'https://www.harmonic.fun/sitemap.xml',
      include: 'https://www.harmonic.fun/news/',
    },
  },
  {
    id: 'axiom-research',
    name: 'Axiom research',
    homeUrl: 'https://axiommath.ai/research/blog/',
    role: 'claimant',
    feed: {
      protocol: 'sitemap',
      url: 'https://axiommath.ai/sitemap.xml',
      include: 'https://axiommath.ai/research/',
    },
  },
  {
    id: 'terence-tao',
    name: 'Terence Tao’s blog',
    homeUrl: 'https://terrytao.wordpress.com',
    role: 'reference',
    feed: { protocol: 'rss', url: 'https://terrytao.wordpress.com/feed/', openPosts: true },
  },
  {
    id: 'gil-kalai',
    name: 'Gil Kalai’s blog',
    homeUrl: 'https://gilkalai.wordpress.com',
    role: 'reference',
    feed: { protocol: 'rss', url: 'https://gilkalai.wordpress.com/feed/', openPosts: true },
  },
  {
    id: 'xena-project',
    name: 'Xena Project blog',
    homeUrl: 'https://xenaproject.wordpress.com',
    role: 'reference',
    feed: { protocol: 'rss', url: 'https://xenaproject.wordpress.com/feed/', openPosts: true },
  },
  {
    id: 'lean-community-blog',
    name: 'Lean community blog',
    homeUrl: 'https://leanprover-community.github.io/blog/',
    role: 'reference',
    feed: {
      protocol: 'rss',
      url: 'https://leanprover-community.github.io/blog/rss.xml',
      openPosts: true,
    },
  },
];

export const websites: readonly FeedManifest[] = WEBSITES.map(
  ({ id, name, homeUrl, role, feed, note }) =>
    defineManifest({
      id,
      name,
      homeUrl,
      role,
      kind: 'feed',
      feed,
      mode: 'lookup',
      state: 'live',
      cadence: 'every-run',
      minIntervalMs: 2000,
      staleAfterHours: 120,
      upstream: null,
      tiers: ['formal'],
      license: {
        spdx: null,
        note: [note, 'A link and one short quote are kept, and never the post']
          .filter(Boolean)
          .join('. '),
        checkedAt: '2026-12-24',
      },
      access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
      attribution: name,
      stores: ['title', 'version_date', 'quote'],
    }),
);
