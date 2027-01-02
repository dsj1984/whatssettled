# Data source audit

Checked on **2026-12-23** (UTC times are given where they matter). This file records what was read, how, and what could not be checked. Counts move daily, so treat every number as a dated observation.

How each fact was obtained is marked like this:

- **[live]**: read directly from the source's API or site during the audit.
- **[repo]**: read from a clone of the source's git repository at the commit named.
- **[copy]**: read from a stored copy of a page, at the retrieval time given.
- **[measured]**: computed by this audit from the above. The method is stated.
- **[unverified]**: not confirmed. What was tried is stated.

## Summary

| Source | Role in MVP | Access | License of what we would store | Independent of the others? |
| --- | --- | --- | --- | --- |
| [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures) | Anchor for formal statements | Git, index JSON | Apache-2.0 (code), CC BY 4.0 (other), some CC BY-SA 4.0 | Yes |
| [Left to Solve](https://lefttosolve.com) | Catalogue and status positions | JSON API, git | Apache-2.0 (Lean), mixed descriptions | **No**, copies Formal Conjectures statements and starting status |
| [Erdős problems database](https://github.com/teorth/erdosproblems) | Anchor for Erdős problems | Git (YAML) | Apache-2.0 | Yes |
| [openai/math](https://github.com/openai/math) | Claims from one lab | Git | Apache-2.0 | Yes, but it is the claimant |
| [Palomar Registry](https://palomar-registry.org) | Machine-check evidence | JSON API | CC0 | Yes, as a checker |
| [Crescent Claim Index](https://crescentmath.org) | Prior art, evidence events | JSON API, CSV | CC BY 4.0 | Yes |
| [OEIS](https://oeis.org) | Reference links only | URL scheme | None stored | Not a status source |

Three findings shape the design:

1. **Registries copy each other.** Left to Solve pins a Formal Conjectures commit. Two sites saying "open" can be one opinion counted twice, so lineage has to be data.
2. **Disagreement is common and measurable.** 165 of the 1,941 problems open in Left to Solve's repository catalog were already marked solved in current Formal Conjectures [measured].
3. **Other people now track AI claims.** The brief says nobody maintains a master list. That is now only partly true. See [Additional sources](#additional-sources-found).

## Left to Solve

- **Site:** <https://lefttosolve.com>. **Repository:** <https://github.com/lefttosolve2/open-math-agents>, read at `0824946` (2026-12-23T20:16Z).

| Item | Finding |
| --- | --- |
| Access | `/api/stats`, `/api/problems`, `/api/problems/<id>`, `/api/solved`, `/p/<id>/agent.txt`, `/status`, and a read-only `/mcp` [live] |
| List endpoint | Parameters `q, kind, source, field, sort, limit, offset`. `limit` is capped at 200 (500 was requested, 200 returned). Items carry `id, title, kind, solved, claimed, pending, difficulty, level, source, fields, prize, liveAgents, excerpt` [live] |
| Detail endpoint | Adds `category, fame, claim, solution, upstreamCommit, lean, module, file, line, ref`. Can reach about 480 KB because proof steps are inlined, 500 at a time [live] |
| Settled problems | Return **HTTP 410** with `{error:"settled", summary, sources, hint}`. An adapter must treat 410 as data, not as a failure [live] |
| Counts, 20:24Z | 62,850 total: 46,605 open, 9,643 known, 6,520 unformalized, 82 warm-up. `/api/stats` is 5.4 MB and lists 79,622 solved items, which are mostly steps rather than whole problems [live] |
| Counts, home page | 62,827 total, 53,240 open, 3,921 "open problems solved here", 76,996 Lean proofs [copy, 03:13Z]. The two "open" figures use different definitions |
| Rate limits | No published number and no rate-limit headers. The guidance is one request every few seconds and not to overload the site [live] |
| Caching | `s-maxage=15` on items and stats, `max-age=60` on lists. No ETag or Last-Modified, so change detection needs our own content hash [live] |
| robots.txt | Allows `/`. Disallows `/api/desk/`, `/api/verdict`, `/a/*?` [live] |
| Cadence | Continuous for proofs. The Formal Conjectures copy is pinned at [`9097e2f`](https://github.com/google-deepmind/formal-conjectures/commit/9097e2f90e66d2f6244209cb1c07f7120d17ec53), dated 2026-11-24, 29 days old at the check [repo] |
| Identifiers | Formal Conjectures declaration names without Lean's `«»` quotes, or slugs prefixed `wp-`, `mo-`, `mse-`, `oeis-a`, `arxiv-`, `opg-`. Steps are `<id>.R<n>.H<k>` |
| Status | `kind` (`open`, `known`, `warmup`, `unformalized`) with `solved`, `claimed` and `pending`. **No timestamp on a status** |
| License | Apache-2.0 for code, Lean and statement files. OEIS, MathOverflow and MSE text is CC BY-SA 4.0. Other descriptions stay their authors' property, per the repository NOTICE [repo] |

**Data quality.**

- `content/open_review.json` (reviewed 2026-12-15) flags **5,147** entries as mis-stated and 4,905 as already in the literature, and confirms 3,945 [repo]. The brief's figure of 4,911 is older.
- `data/status_overrides.json` holds 172 hand-made overrides: 134 claimed, 23 solved, 15 open [repo].
- The agent brief for [weak BSD over ℚ](https://lefttosolve.com/p/WeierstrassCurve.Affine.Rat.weakBSD/agent.txt), generated 20:23Z, says about one in five problems listed as open turned out to be solved elsewhere, and still lists the problem as open [live].

- `kind: unformalized` is also what the site gives questions too vague to state formally. Of the 2,155 well-regarded MathOverflow questions it lists, 507 carry it, and many of those ask for a book or an opinion [measured, 2026-12-24].
- For entries from arXiv and MathOverflow the site repeats that the problem was open when somebody wrote about it. It gives no date and no sign that anyone looked again.

**Pending proofs, 2026-12-28.** `pending: true` means what the page of the entry prints: "Proof accepted · statement being verified". Lean accepted a proof, and the site says that the problem "counts as solved only once reviewers confirm that the statement matches it and that the result is new". 30,098 open entries had such a proof [measured]. Reports that call about 70% of the mathematics "settled in Lean" count these too. We store them as claims. `state: reported` (a link to a solution elsewhere, not confirmed) and `state: held` (the formal statement is wrong) say nothing about a verdict and are not read.

**Other lists of the site, 2026-12-28.**

| List | Entries | Read? |
| --- | --- | --- |
| [Physics](https://lefttosolve.com/api/physics) | 77: 69 open, 8 with a proof under review | Yes, by `left-to-solve-science` |
| [Biology](https://lefttosolve.com/api/biology) | 49, all open, with 122 checked computations | Yes, by `left-to-solve-science` |
| [Computer science](https://lefttosolve.com/api/cs) | 506: 362 open, 144 with a proof under review | Yes, by `left-to-solve-science`. 78 are single machines or programs that may never halt. They have pages since 2026-12-29, when the owner asked for all problems of the list |
| [Chemistry](https://lefttosolve.com/api/chemistry) | 139: 89 open, 50 with a proof under review | Yes, by `left-to-solve-science` |
| [Neurology](https://lefttosolve.com/neurology) | 63: 2 open, 61 with a proof under review | Yes, by `left-to-solve-science`, since 2026-12-29. It has no address of its own for programs, but `/api/problems?source=Neurology%20(Lean)` gives all 63. That holds only problems that ask for a proof, so compare the count with the page if other kinds appear |

Computer science and chemistry were compared with our pages by title, name and wording, and the likely pairs were read side by side. 39 ask what a page here asks and join it. Their `known` texts are not stored, because nothing licenses them.

**What we may show of these lists.** The NOTICE of the repository puts every Lean file in `statements/`, `proofs/` and `reductions/` under Apache-2.0, so a page shows the file of its problem. On 2026-12-28 there was one for 434 of 506 in computer science, 104 of 139 in chemistry, 24 of 77 in physics and none in biology. The descriptions belong to their authors and are not copied. Pages state those questions in our own words instead.

Only a Lean proof that a maintainer signed off settles a problem of physics or biology there. Computed bounds never do ([rules](https://lefttosolve.com/physics/verify)).

**Use:** full list sweep once a day (315 requests at one every three seconds, about 16 minutes). Fetch detail only for rows that changed and belong to a problem we publish. Store identifiers, titles, statuses and hashes. Do not republish descriptions.

## Formal Conjectures

- **Repository:** <https://github.com/google-deepmind/formal-conjectures>, read at `064100a` (2026-12-23T15:24Z).

| Item | Finding |
| --- | --- |
| Access | Git, plus an [index JSON](https://google-deepmind.github.io/formal-conjectures/data/conjectures.json) rebuilt on each push [live] |
| Index fields | `theorem, module, displayTheorem, githubPath, githubUrl, sourceUrl, collection, category, categoryLabel, subjects[], hasFormalProof, formalProofs[{link, kind, conditions}]` |
| Counts | 11,815 declarations in 2,403 files. **2,419 research open, 3,914 research solved** [measured with a namespace-aware parser]. A plain text search gives 2,424 and 3,918 |
| Problems, not lemmas | 6,333 research declarations, of which 2,851 are named variants or parts. They sit in 2,383 files [measured] |
| Formal proofs | 2,345 solved declarations link a formal proof. The files hold 1,369 Palomar links (568 distinct IDs) and 106 openai/math links [measured] |
| Cadence | 45 to 65 commits on many days in December [repo] |
| Identifiers | Lean declaration names. Good but not permanent, since files are renamed |
| Status | `@[category research open]` or `research solved` on the declaration. **"Solved" does not say proved or disproved.** For a statement tagged `question`, a leading `¬` means the answer was no. The older `answer(False)` form is [no longer used](https://github.com/google-deepmind/formal-conjectures/blob/main/CONTRIBUTING.md) (checked 2026-12-23) |
| License | Apache-2.0 for software, CC BY 4.0 for other material. Text from Wikipedia, MathOverflow and OEIS is CC BY-SA 4.0 [repo] |
| Rate limits | None of its own. Ordinary GitHub git access |

**Data quality.** A solved mark lags the claim. Weak BSD, abc and Beal were still `research open` at the check despite public Lean proofs. That is caution as much as lag, because [`PROOFS.md`](https://github.com/google-deepmind/formal-conjectures/blob/main/PROOFS.md) normally asks for a Palomar entry first.

**Use:** the anchor for formal statements. Every research declaration becomes a statement with its source text, commit and hash.

**The words above each statement** (its docstring) are CC BY 4.0, and pages quote them since 2026-12-28. Left out are the folders `Wikipedia`, `Mathoverflow`, `OEIS`, `Arxiv` and `Kourovka`, and any file that links to one of those sites, because such text can be copied from them under another license or none.

## Palomar Registry

- **Site:** <https://palomar-registry.org>. **Data host:** `data.palomar-registry.org`.

| Item | Finding |
| --- | --- |
| Access | `/api/v1/results` with `q, arxiv, msc, trust, order, from, to, id, repo, cursor`, 25 per page. Also `/entries/{id}-vN.json`, `/feed.xml`, `/recent.json`, `/schema-v3.json` [live] |
| Paging rule | HTTP 409 means the result set changed and the walk must restart [live] |
| Counts, 20:24Z | 4,099 results from 3,113 projects [live] |
| Identifiers | `PALOMAR-YYYY-MM-DD-NNNNNN` with an integer version. Stable and versioned |
| Fields | Includes `formalization{theorem_names, permitted_axioms, lean_toolchain}`, `provenance`, `verification`, `review`, `trust`, `status`, `version` |
| Status | Registration means Comparator, the Lean kernel and a second kernel passed, plus an AI editorial review. It explicitly does not certify novelty or human expert review |
| Rate limits | None published. `cache-control: no-store` on results, 60 seconds on entries |
| License | CC0, with open CORS [live] |

**Data quality.** Coverage is by submission. A search for the repository `openai/math` returned **0** entries, so absence from Palomar means "not registered" and nothing more. Beal's conjecture is present as [PALOMAR-2026-12-19-000279](https://data.palomar-registry.org/entries/PALOMAR-2026-12-19-000279-v1.json), a third-party port of OpenAI's proof.

**Use:** the main source of machine-check assertions. About 164 requests for a full walk, then incremental by `from`.

## Erdős Problems

- **Site:** <https://www.erdosproblems.com>. **Database:** <https://github.com/teorth/erdosproblems>, file `data/problems.yaml`, read at `8c7e3d5` (2026-12-23T15:57Z).

| Item | Finding |
| --- | --- |
| Access | YAML in git. The site itself refuses automated fetches, so it is not a data source for us |
| Counts | **1,221 problems**, 114 with prizes [measured] |
| Status, informal | open 568, proved 340, disproved 145, solved 104, falsifiable 29, verifiable 9, not disprovable 9, decidable 8, not provable 5, independent 4 [measured] |
| Status, formal | Lean 544, unformalized 677. Statements formalized: 1,109 [measured] |
| Other links | 429 problems link to 573 OEIS sequences. 213 carry a forum proof claim [measured] |
| Identifiers | The problem number. Stable |
| Cadence | Several commits on most days [repo] |
| License | Apache-2.0 for the database [repo]. No license text was found for the website's own prose |
| Rate limits | Not applicable to git |

**Important policy signal.** The repository README says erdosproblems.com stopped displaying statuses and solved tallies on 2026-10-06. The discussion behind that decision could not be read: the forum refuses automated access, and that was respected. A stored copy of [problem 1](https://www.erdosproblems.com/1), of unknown date, showed "open" where the YAML says disproved with a Lean proof.

**Use:** YAML only. Link each status to the database's [interactive table](https://teorth.github.io/erdosproblems/), which shows it, and each problem to the site. Never fetch the site, never quote its prose. Credit "Erdős problems database contributors". Follow its lead and publish no solved-count leaderboards.

**As built, 2026-12-24.** 4,114 records from 165 pages. Paging is by cursor. All entries are `registered`, and 16 carry the trust level `qualified`. The adapter walks everything once a day, because results change after they are published.

## openai/math

- **Repository:** <https://github.com/openai/math>, read at [`25d68c0`](https://github.com/openai/math/commit/25d68c0) (2026-12-19).

| Item | Finding |
| --- | --- |
| Access | Git only, no index JSON. The parse targets are `CONTENTS.md`, `history.md`, `lean/formalization.yaml`, `lean/docs/NNN.md` and `lean/ComparatorChallenges/*.json` |
| Counts | The README says 756 manuscripts in 381 families with about 42% of top-line results formalized. The audit counted 755 PDF links, family numbers up to 386, 254 Lean scope documents and 463 comparator challenges with 637 theorem names [measured] |
| Releases | Dated in `history.md`: Oct 7, 26, 29, Nov 23, 24, Dec 4, 12, 14, 19 [repo] |
| Identifiers | Family number, manuscript directory name, comparator theorem name. Directory names include dates, so revisions move paths |
| Status | None. It is a claimant. Withdrawals are recorded: 3 manuscripts withdrawn and 14 revised on 2026-10-07 [repo] |
| License | Apache-2.0 [repo] |
| Rate limits | Not applicable. 235,902 `.lean` files, so use a blobless partial clone |

**Data quality.** The README describes the contents as "raw research data, rather than polished academic papers". The Lean scope documents are unusually candid about what is and is not formalized, and are the best input for claim scope. Only **2 of 637** comparator theorem names equal a Formal Conjectures name: weak BSD and Beal [measured]. Name matching alone will not connect lab claims to problems.

**Use:** one claim for each comparator challenge and each manuscript, evidence at comparator level.

**As built, 2026-12-24.** 384 records. OpenAI is recorded as claiming and formalizing, never as checking itself. Of 32 distinct proof files that Formal Conjectures links to, 27 are the proof of exactly one challenge. Since 2026-12-27 the abstracts and the text of the challenges are read too, so that a new release reaches the pages by itself: [SPEC 3.6 and 4.12](SPEC.md#412-finding-new-results).

## OEIS

| Item | Finding |
| --- | --- |
| Role | Reference only. No OEIS content is stored |
| Reference format | `A` plus six digits, for example `A000045` |
| Resolves to | `https://oeis.org/A000045`. JSON is at `https://oeis.org/search?q=id:A000045&fmt=json` |
| Bulk | [oeis/oeisdata](https://github.com/oeis/oeisdata) mirrors every sequence as `seq/A000/A000045.seq` |
| License | CC BY-SA 4.0. Any future display of names or terms needs credit, a link and share-alike |
| Rate limits | No published number found [unverified, the site was searched] |
| Status | OEIS has no status field. Openness appears only in comments |
| References in our sources | 573 sequences from the Erdős YAML, 581 links in Formal Conjectures [measured] |

A nightly link check on OEIS is not needed. The A-number format is validated by pattern, and the site is not called.

## Crescent Claim Index

- **Site:** <https://crescentmath.org>. Version 0.1.2, released 2026-12-15.

| Item | Finding |
| --- | --- |
| What it is | A hand-curated index of claims, mostly from AI systems, where each claim carries dated evidence events |
| Counts, 20:25Z | 33 claims, 190 events [live] |
| Access | `/api/v1/claim-index.json`, CSV files, `CITATION.cff`. Sends an ETag [live] |
| Identifiers | `ci-0001` onward, never reused |
| Status | Phases: Claimed, Artifact public, Machine-checked, Read by a person, Reproduced or reviewed. A phase measures how far a claim has been checked, not whether it is true |
| License | CC BY 4.0 [live] |

**What to learn from it.**

- Events are append-only, and a claim's phase follows from its events.
- "Read by a person" needs a named reader who is not a claimant.
- Each claim says what has *not* been shown and what would change the assessment. This is the best idea in the field and is adopted in our claim model.

**What it does not do.** It has no problem identity, no comparison between registries, no plain-language page, and it grows only by hand. It had no entry for BSD, the Jacobian conjecture or the smooth Poincaré conjecture at the check. Hand curation has a visible cost: the Beal entry said no outside check existed as of 12-15, while [Sutherland's page](https://math.mit.edu/~drew/beal/) reports completed checks updated the same day.

**As built, 2026-12-24.** 33 records. 11 claims are about a statement we list. A check that covers only part is kept as partial. Events that change a statement or correct an entry are not evidence and are skipped.

**Use:** ingest as evidence events with credit. Propose cooperation after launch.

## Andrew Sutherland's re-checks

- **Site:** <https://math.mit.edu/~drew/>. Audited on 2026-12-24.

| Item | Finding |
| --- | --- |
| What it is | Pages where Andrew Sutherland (MIT) runs published Lean proofs again with Comparator and several independent kernels, using Claude Code |
| Access | HTML. [`robots.txt`](https://math.mit.edu/robots.txt) allows it and asks for 5 seconds between requests, which we keep. No terms of use found |
| Counts | 14 pages linked from his news. 8 are about openai/math and share a table of challenges and results, with 34 challenges by OpenAI. 6 are each laid out differently |
| Identifiers | The family and challenge names of openai/math |
| Status | "every check passes" or "all 8 checks pass", with the date the page was updated |
| License | None stated. We keep names, results, dates and links |

**Data quality.** He names the Formal Conjectures declarations whose text is the same as the statement checked, and says that whether a statement matches the paper is a separate question. The date moves with any edit of a page, so the first date for a commit counts.

**Use:** independent checks of OpenAI's proofs. The six other pages stay in `curation/evidence/`. A new page of that kind appears in the data as a record without facts.

## arXiv

Checked 2026-12-24.

- **What it is:** the preprint server where most mathematics appears first. About 650 new or changed mathematics papers a day.
- **Access:** the OAI-PMH interface at `https://oaipmh.arxiv.org/oai`, made for harvesting. No key. About 1,300 records a page, three seconds between requests. Selection is by day, and a `from` later than today is an error. `robots.txt` on `export.arxiv.org` disallows everything, so this project uses the OAI-PMH host only for the search.
- **License:** descriptions are CC0. Each paper has its own license, so we link to papers and copy one sentence of the abstract.
- **Traps:** `created` is the date of the newest version, not the first. The identifier gives the month of the first. A withdrawn paper stays listed, and only its comments say so.
- **Use:** leads, never positions or claims. See [SPEC 4.12](SPEC.md#412-finding-new-results).

### Papers that pose a problem

Checked 2026-12-24. Read by the adapter `arxiv-problems`.

- **What it is:** the abstracts of the 3,367 papers that Left to Solve lists.
- **Access:** through [DataCite](https://support.datacite.org/docs/api), which registers a DOI for every arXiv paper and holds its title, authors, areas, dates, abstract and comments. 100 papers a request, so 34 requests. No key. The [limit](https://support.datacite.org/docs/rate-limit) is far higher, and the API has no `robots.txt`.
- **Why not arXiv itself:** its interface for single papers is on `export.arxiv.org`, whose `robots.txt` disallows everything. The OAI-PMH host gives one paper at a time, or all of a day.
- **License:** DataCite's metadata is [CC0](https://support.datacite.org/docs/datacite-data-file-use-policy), and so are arXiv's descriptions.
- **Traps:** a title is that of the paper, which can be about something it proves. About one abstract in 16 never says what is open, and gets no page.

## MathOverflow

Checked 2026-12-24. Read by the adapter `mathoverflow`.

- **What it is:** a site where mathematicians ask each other questions. Left to Solve lists about 35,800 of them.
- **Access:** only the [Stack Exchange API](https://api.stackexchange.com/docs). The website's `robots.txt` disallows everything, so its pages are linked and never fetched. Without a key a program gets 300 requests a day per address and 25 pages of 100 per list, which is why the adapter reads three lists. An address shared with others can run out early.
- **License:** text is CC BY-SA, version 2.5, 3.0 or 4.0 by date. We do not copy it. The [API terms](https://stackoverflow.com/legal/api-terms-of-use) ask for visible credit, with links to the question and to the person who asked.
- **Votes:** in the list, with "accepted answer" and "answers that earned votes". Of the questions that Left to Solve lists, 207 have 25 votes and no accepted answer, and about 1,950 more have 10 votes and no answer that earned one.
- **Traps:** many well-liked questions ask for a list, a book or advice.

## Websites of AI labs and mathematicians

Looked at on 2026-12-24 for the search in [SPEC 4.12](SPEC.md#412-finding-new-results).
All of them allow every program in `robots.txt`. We keep the title, the date, a link
and one quote of at most 40 words.

| Website | How it is read | Terms |
| --- | --- | --- |
| [OpenAI](https://openai.com/news/) | [RSS](https://openai.com/news/rss.xml), titles and summaries only | They forbid extracting data from its services by program. The feed is made for programs, so the posts stay closed |
| [Google DeepMind](https://deepmind.google/blog/), [Google Research](https://research.google/blog/) | RSS, then each new post | Automated reading is allowed as far as `robots.txt` goes |
| [Harmonic](https://www.harmonic.fun/news/) | [Sitemap](https://www.harmonic.fun/sitemap.xml), then each new post | They forbid automated reading that is excessive. This is one page per post, once |
| [Axiom](https://axiommath.ai/research/blog/) | [Sitemap](https://axiommath.ai/sitemap.xml), then each new post | None found |
| Blogs of [Terence Tao](https://terrytao.wordpress.com), [Gil Kalai](https://gilkalai.wordpress.com) and the [Xena Project](https://xenaproject.wordpress.com) | RSS with the whole posts | Nothing about programs in those of WordPress.com |
| [Lean community](https://leanprover-community.github.io/blog/) | RSS | None found |
| Anthropic | **Not read** | They forbid access by program |
| Quanta Magazine | **Not read** | They forbid automated collection |
| Math, Inc. | **Not read** | None found. The sitemap has no dates, so nothing tells what is new |

## NASA Exoplanet Archive

Checked and added on 2026-12-24. The archive serves its tables through [TAP](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html), and three requests a day read everything: the planets, how many papers measured each, and the page of [removed planets](https://exoplanetarchive.ipac.caltech.edu/docs/removed_targets.html), which names the papers that refute them. It gave 6,557 planets. It asks for an [acknowledgement](https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html) and sets no other condition that we found. Its robots.txt allows us and says `ai-train=no`, which is not what we do.

## exoplanet.eu

Checked and added on 2026-12-24. [The catalog](https://exoplanet.eu/catalog/) can be downloaded as one CSV file, under CC BY 4.0 according to the foot of its pages. It gave 11,921 entries. Without an empty `query_f` in the address it leaves out everything that is not confirmed. There is no robots.txt. Connections from our build machine were often cut off, so a run may need its retries.

**Matching with NASA.** 6,243 planets are in both. Many have different names, so names alone are not trusted: a pair is refused when the length of the year differs by more than 1.5 times, which happened 58 times. Some of those are planets of one star whose letters the two catalogs swap. The golden set holds 100 pairs drawn by place in the sky and length of the year. 94 are joined, 6 are kept apart and none is wrong.

**Real disagreements.** NASA lists 10 planets as false positives that exoplanet.eu lists as confirmed.

## Particle Data Group

Checked and added on 2026-12-24. The ratings of particles are on about 20 pages of [pdgLive](https://pdglive.lbl.gov/), and the *Review* is under CC BY 4.0. Its [API](https://pdgapi.lbl.gov/doc/) is meant for occasional use, so we read the pages once a month, slowly. They gave 416 particles. Baryons have one to four stars, and mesons a dot or none. The names are in LaTeX, and an unknown command stops the page instead of showing a wrong name.

## Gravitational Wave Open Science Center

Checked and added on 2026-12-24. [The event API](https://gwosc.org/eventapi/) gives all lists as JSON, under CC BY 4.0. It is read as two sources, because the lists have two authors. The teams of LIGO, Virgo and KAGRA have 521 signals. The [IAS-O3a list](https://gwosc.org/IAS-O3a/) is by an outside group that searched the same data, and has 42. An event is named after the second it came, so the two match exactly. The lists of the first detectors are left out, because one of their signals was a planted test.

## FORRT: FLoRA and FReD

Checked 2026-12-24.

- **What it is:** the Framework for Open and Reproducible Research Training keeps two tables of studies that repeated a published one. FLoRA is the current library: 2,884 pairs of a repeat and an original, about 2,616 originals. FReD is the older table, and the only one with a sentence on what was tested.
- **Access:** CSV files on Zenodo, deposits [24461022](https://doi.org/10.5281/zenodo.24461022) for FLoRA and [24461606](https://doi.org/10.5281/zenodo.24461606) for FReD. `robots.txt` on Zenodo disallows the record API, so the newest version comes from the canonical link of the record page. OSF answers automated readers with 403 and is not used.
- **License:** CC BY 4.0 for both. The outcome quotes in FLoRA are copied from papers, so they are not stored.
- **Values:** `successful`, `failed`, `mixed`, `statistically successful but flawed`, `uninformative` and `descriptive only` for the 2,659 repeats with new data. The 225 re-runs of the same data have words for the computation and for robustness.
- **Traps:** rows span several lines. One paper can have many rows. FReD's descriptions are sometimes about the repeat, or only repeat the title, and those are dropped. 741 papers are in both tables, and their titles and years agree in all of them.
- **Lineage:** both are FORRT's, so they count as one voice.
- **Use:** claims, evidence and `replicated` or `reproduced` assertions. Never a position, because FORRT gives no verdict of its own on a finding.

## OpenAlex

Checked 2026-12-24.

- **Access:** `https://api.openalex.org/works` with a list of up to 100 IDs. No key.
- **License:** CC0.
- **Traps:** a paper has up to three topics, and their scores move with every release. Only their order is stored.
- **Use:** the field of a paper, and nothing else.

## Crossref with Retraction Watch

Checked 2026-12-24.

- **Access:** `https://api.crossref.org/works` with a list of DOIs. The public limit for lists is one request a second and one at a time, and a list of 40 takes several seconds.
- **License:** Crossref puts no restriction on the reuse of its metadata. Abstracts can be protected, and are not read.
- **Values:** the `updated-by` field lists notices: retraction, withdrawal, expression of concern, correction and others. The publisher and Retraction Watch often report the same one.
- **Traps:** one value that is not a DOI makes the whole list fail.
- **Use:** `retracted` assertions about papers that we already list. A retraction alone never creates a page.

## GenCC

Read on 2026-12-24. The [Gene Curation Coalition](https://thegencc.org/) collects what expert groups say about links between a gene and a disease.

- **Access:** one [CSV](https://thegencc.org/download) of 28 MB, made for programs, with a limit of 20 downloads a day. Its `robots.txt` allows readers other than the AI and SEO crawlers it names, with a delay of 10 seconds. It names Anthropic's crawlers, so only our own reader fetches it. We read it once a week.
- **Kinds of disease:** the disease IDs come from the [Mondo Disease Ontology](https://mondo.monarchinitiative.org) (CC BY 4.0), so the same adapter reads its file on GitHub, 46 MB, and keeps the wider kinds of each listed disease. The rings sort the links by them.
- **License:** CC0. It asks for credit to GenCC and its groups. It says that the data is not for diagnosis or medical decisions.
- **Content** [measured]: 31,860 verdicts from 19 groups on 16,348 links, where a link is a gene, a disease and a way of inheritance. At least two groups judged 6,329 links. Of those, 24 have a group that calls the evidence definitive, strong or moderate beside one that disputes, refutes or finds none.
- **What we keep:** 24,323 verdicts on 8,814 links: those that two groups judged, and those that one group alone calls definitive or strong, or disputes or refutes. The other 7,500 have weaker support from one group. The notes of the groups are not kept.
- **Traps:** a few dates are typing errors, such as 1930. The older format of the file ended on 2026-09-30.

## Mammal Diversity Database and ITIS

Read on 2026-12-24. Both say which mammals are species of their own. A page asks that question for one animal.

- **[Mammal Diversity Database](https://www.mammaldiversity.org/):** [CSV on Zenodo](https://doi.org/10.5281/zenodo.4139722), CC BY 4.0, version 2.5 with 6,904 species. The editors note why they treat an animal as they do and cite the papers. The name of the file holds the version, so it is found on the record's page. Its copy of the IUCN Red List status is not kept, because the Red List has terms of its own.
- **[ITIS](https://www.itis.gov/):** run by United States agencies and partners. A [search service for programs](https://www.itis.gov/solr_documentation.html), CC0, no key. One request gives all 25,306 names of mammals (17 MB, 12 seconds). The service has no `robots.txt`.
- **How they are matched** [measured]: by the last word of the name, its first author, its year and the family. Zoological naming never changes the first three when an animal is moved. Nothing is matched by likeness. A name is left out when two animals in one list share all four parts, or when ITIS leads to two species. 100 pairs drawn at random were read, and all were the same animal. Claude read them, not a zoologist.
- **Which get a page** [measured]: 6,876 species, all but the few that cannot be told apart by those four parts. 1,016 of them are flagged as questionable or were split from another. ITIS has 5,766, and treats about 300 as part of another species.

### Sources for biology that we do not read

Checked on 2026-12-24.

| Source | Why not |
| --- | --- |
| [Conservation Evidence](https://www.conservationevidence.com/content/page/83) | CC BY-NC, which does not fit our CC BY data. Its `robots.txt` also turns away AI readers. Its book of 2021 is CC BY, and is used as `conservation-actions` |
| [Paleobiology Database](https://paleobiodb.org/) | A very good fit: every published opinion on whether an extinct animal is valid. But `robots.txt` closes `/data1.2/`, its API. **Worth asking its team** |
| [ReproSci](https://reprosci.epfl.ch/workspaces/3tebs5), claims on the immunity of flies | Its page says the data cannot be reused in a publication without the authors' agreement. **Worth asking** |
| Cancer biology repeat project | OSF answers automated readers with 403. FORRT already lists many of its repeats |
| Brazilian Reproducibility Initiative | [Data](https://doi.org/10.7910/DVN/ZJRDIV) is CC BY 4.0, but Harvard Dataverse and OSF answer with 403 |
| World bird lists (AviList, IOC, Clements) | Their sites turn away automated readers |
| NCBI Taxonomy | `robots.txt` on its file server closes everything |
| [Open Tree of Life](https://tree.opentreeoflife.org/) | Its site answered 503. **Not checked** |
| [ChecklistBank](https://www.checklistbank.org/), the Catalogue of Life | Checked 2026-12-25. `robots.txt` closes everything |
| Catalog of Fishes, AmphibiaWeb | Checked 2026-12-25. Both turn away automated readers |
| [Lindken et al.](https://doi.org/10.1111/gcb.17107), 856 land animals still lost | Checked 2026-12-25. Dryad has the table under CC0, and answers automated readers with 403. **Worth asking** |

## Climate assessments: NCA5 and the IPCC's risk diagrams

Checked 2026-12-24.

### Fifth US National Climate Assessment (NCA5, 2023)

- **Access:** web pages, one for each chapter. The government closed its own site in 2025. The former Climate.gov team hosts an unchanged copy at [nca5.climate.us](https://nca5.climate.us/), and its `robots.txt` allows everything.
- **License:** CC0. [Appendix 1](https://nca5.climate.us/chapter/appendix-1) says that the authors gave up all rights to the content. Figures can belong to others and are not read.
- **Values:** `low`, `medium`, `high` and `very high confidence`, often with a likelihood such as `very likely`. The ratings stand inside the sentences, in marked elements. A few statements are called `unequivocal` instead.
- **Traps:** chapter 18 writes its ratings as plain text, and one rating in chapter 24 is misspelled. Neither place is used.
- **Checked:** all 70 statements and their ratings are the same in the PDF chapters of the report.

### Risk diagrams of the IPCC ("burning embers")

- **Access:** one JSON file on Zenodo, [12626977](https://doi.org/10.5281/zenodo.12626977), with 178 diagrams from the reports of 2001 to 2022. The version is part of the file's name.
- **License:** CC BY 4.0. Its authors [say](https://climrisk.org/cree/ember/31/) that the IPCC confirmed the data may be shared. The descriptions in the file quote the IPCC and are not stored.
- **Values:** `L`, `M`, `MH`, `H` and `VH` for each step between two levels of risk. Older reports leave some out.
- **Traps:** diagrams for the ocean count the warming of the sea surface, and a few count sea level, carbon dioxide or land use. The last three are not read. Some names have spelling mistakes, which are kept.
- **Checked:** the range and rating of all 98 risks are the same on the project's own web pages.

### Climate sources that cannot be used

- **ClimateX** and other copies of IPCC statements: the dataset says CC BY 4.0, but the [IPCC's terms](https://www.ipcc.ch/copyright/) allow only short excerpts and no derived collections.
- **Data service of the US Global Change Research Program**: offline.

### Farming practices, waiting

- **[Farming practices library](https://data.europa.eu/89h/4e3c371a-be72-4ea0-aa0b-45f8cdda2064)** of the European Commission's Joint Research Centre: which farming practices help or harm soil, water, climate and harvests, according to published meta-analyses. Its sites are closed until 3 January 2027, so neither the file nor its license could be read.

## ReproDB

Checked 2026-12-24.

- **What it is:** a list of papers in security and systems research whose code was examined by the artifact evaluation committee of the conference, with the badges they got. It gathers the results pages of [secartifacts](https://secartifacts.github.io) and [sysartifacts](https://sysartifacts.github.io), which state no license.
- **Access:** two JSON files, [artifacts.json](https://reprodb.github.io/assets/data/artifacts.json) with 3,455 papers and `paper_authors_map.json` with the authors of 2,165. Updated about once a month.
- **License:** Apache-2.0. The names of authors come from DBLP.
- **Values:** 1,470 papers carry `reproduced`, which says that the committee ran the work and got the main results. Other badges are about the code.
- **Traps:** badges are spelled in many ways. The `doi` field is that of the code, not of the paper. Some addresses of papers are cut off. Names of authors are missing for 584 papers, mostly of 2026.
- **Use:** claims, and `reproduced: passed` by the committee. A missing badge is never read as a failure.

## Epoch AI

Checked 2026-12-24.

- **Access:** [benchmarks.csv](https://epoch.ai/data/benchmarks.csv), 2,223 runs, updated daily. This file holds only Epoch's own runs. What it collected from others is in other files, under their own licenses, and is not read.
- **License:** CC BY 4.0.
- **Values:** a score between 0 and 1 with its standard error, the setting for thinking, the date and a link to the log.
- **Traps:** the setting is part of the model's name, as in `gpt-5_high`. A few rows are chains of several models. Tests on programming use a selection of tasks and Epoch's own tools, so only GPQA Diamond is compared, with 260 models.
- **Use:** `reproduced` assertions. We make the comparison, and the page says so.

## Hugging Face and LLM Stats

Checked 2026-12-24.

- **What they are:** where the makers of models report scores. Hugging Face has a [public API](https://huggingface.co/docs/hub/leaderboard-data-guide) for the scores that model cards state. [LLM Stats](https://github.com/JonathanChavezTamales/llm-leaderboard) lists what companies wrote about models without a card, with links. Its open data ends in October 2025.
- **License:** none stated for the numbers on Hugging Face, so only names, scores and links are stored, which are facts. LLM Stats is CC BY 4.0.
- **Traps on Hugging Face:** many entries copy another card, a paper or an outside run. Only an entry whose source is the model's own card counts, which leaves 72 of 138. Some scores are majority votes over many tries.
- **Traps in LLM Stats:** it often does not say which of the three GPQA sets was used, and then the score is left out. A page about a new model repeats older ones without their version. One such line put a newer GPT-4o's score on the version of August 2024.
- **Use:** claims by the makers. 39 models have both a reported score and a run by Epoch: 33 agree, 6 do not.
- **Gap:** no open source lists what companies reported about closed models after October 2025.

## Lists of attacks on encryption: PQShield's zoo and ngcc.dev

Checked 2026-12-24.

- **What they are:** two teams that follow new schemes meant to withstand quantum computers. PQShield's [Signatures Zoo](https://github.com/PQShield/nist-sigs-zoo) has 134 schemes. [ngcc.dev](https://ngcc.dev), by Markku-Juhani Saarinen, has 119 entries of China's competition and 9 of NIST's.
- **Access:** YAML files in git, and two HTML pages. Both change almost every day.
- **License:** the zoo's data is CC BY-SA 4.0 and ngcc.dev states none. Only facts are stored: names, numbers, dates, counts and severity. The text of a finding is never stored.
- **Values:** the zoo marks broken parameter sets and warnings. ngcc.dev gives each finding a severity, a scope and a status, such as `confirmed`, `lead` or `withdrawn`.
- **Traps:** a name can stand for two schemes, such as the UVW signature and the UVW key exchange. The competition's number tells them apart.
- **Use:** positions. 85 schemes are in at least two of our sources. In 14 cases ngcc.dev lists a confirmed serious finding and the zoo does not.

## crypto-status

Checked 2026-12-24.

- **What it is:** [what eight agencies say](https://github.com/quacktheplanet/crypto-status) about 34 encryption methods in 17 official documents, among them NIST, NSA, BSI and ANSSI.
- **License:** CC0. **Access:** one JSON file in git.
- **Traps:** an agency can approve a method for one use and refuse it for another, or set a last year. The page shows all of its words.
- **Use:** one position for each agency and method.

## PeriodO

Checked 2026-12-24.

- **What it is:** a [gazetteer](https://perio.do/en/) of how scholars and institutions define historical periods. 508 publications, 9,537 definitions.
- **License:** public domain. **Access:** [one JSON file](https://data.perio.do/d.json), always sent with zstd compression, which Node 26 reads and Node 22 does not.
- **Traps:** some editors typed 2670 BC as the ISO year -2670, which is 2671 BC, so a plain year in the author's own label wins. A few minus signs are missing. Two dynasties can share a name.
- **Use:** positions, for the 244 periods that at least two authors date in the same area.

## ChronOntology

Checked 2026-12-24.

- **What it is:** [a list of periods](https://chronontology.dainst.org) by the German Archaeological Institute, with dates taken from handbooks. 1,423 entries are its own. The rest are copies of PeriodO and the Getty's list, and are not read.
- **License:** CC BY 4.0. Its descriptions are not stored.
- **Traps:** long answers are cut off in the middle, so it is read ten entries at a time, and one at a time when that fails. Places are numbers in a second service. 478 entries have an English name, a place and both dates. Of the 29 names and areas it shares with all of PeriodO, 17 repeat dates that PeriodO has from the same book.
- **Use:** positions, on pages that PeriodO opens.

## FDA lists of accelerated approvals

Checked 2026-12-24.

- **What it is:** [eleven web pages](https://www.fda.gov/drugs/nda-and-bla-approvals/accelerated-approval-program) of the U.S. Food and Drug Administration with one table each. They list drugs that were approved before the trials that must confirm a benefit were done. Each approval is on a list of ongoing, verified or withdrawn ones.
- **License:** public domain, by the [website policies](https://www.fda.gov/about-fda/about-website/website-policies) of the FDA. Its `robots.txt` allows the pages and asks for 30 seconds between requests, so a read takes about six minutes. It runs once a week.
- **Count:** 349 approvals. Trials are ongoing for 99, a benefit is verified for 200, and 50 were withdrawn.
- **Identity:** the FDA gives no numbers. The drug and the day of its approval name one. Only where several uses were approved on one day does the text of the use tell them apart.
- **Traps:** a row for each required trial, so an approval can have several. The lists do not say why an approval was withdrawn, so no page says that a trial failed. They also keep drugs that are no longer sold, such as Oxbryta, which its maker [took off the market over safety](https://www.fda.gov/drugs/drug-safety-and-availability/fda-alerting-patients-and-health-care-professionals-about-voluntary-withdrawal-oxbryta-market-due), and do not say so. An approval can be on two lists while the FDA moves it.
- **Still sold?** The FDA's [list of products](https://open.fda.gov/apis/drug/drugsfda) says which brands are discontinued, through a public API without a key. The page of such a brand says so above the headline. The list runs late: it did not mark Aduhelm, whose approval was withdrawn in 2024. So no page says that a brand is still sold. Vaccines and many biologics are not on that list, and there the page says that it is not known.
- **Left out:** a twelfth list of cancer approvals for new doses and forms, because medicine has no pages about doses.

## QIQCOP Zoo

Checked 2026-12-24.

- **What it is:** [266 questions](https://qiqc-op.com) in quantum information, 218 unsolved and 48 solved. One [JSON file](https://qiqc-op.com/api/index.json) holds them all, with a permanent ID for each.
- **License:** CC BY 4.0 for contributions. robots.txt allows all but random pages.
- **Trap:** it says "Solved" and not which way, so we do not say either.

## Open Problems in Quantum Mechanics

Checked 2026-12-24.

- **What it is:** [280 entries](https://openquantumproblems.com) by Jean-Philippe Bruneton, on quantum information and mathematical physics. One HTML page each, and a sitemap with the date of the last edit.
- **License:** CC BY 4.0. robots.txt allows all but its API, so the pages are read and the API is not.
- **Traps:** half of the sharp questions are "Claimed solved", which means announced and not checked. Links to the QIQCOP Zoo mean "related": of 84 links, 21 lead to the same question.

## The Open Problems Project

Checked 2026-12-24.

- **What it is:** [78 problems](https://topp.openproblem.net) in computational geometry, kept since 2001 by Demaine, Mitchell and O'Rourke, and still edited.
- **License:** none, so only titles, status words and links are stored.
- **Trap:** the status is prose. It is read only when it opens with "Open", "Solved" or "Settled".

## 1000+ theorems

Checked 2026-12-24.

- **What it is:** [1,200 theorems](https://1000-plus.github.io) from Wikipedia's list of theorems, one YAML file each, with a subject class and who proved it in which proof assistant.
- **License:** the Unlicense (public domain).
- **Traps:** several theorems share a name, and only the linked article tells them apart. The class `00` holds physics. Some are called theorems and are principles or conjectures, such as the no-hair theorem. An entry can be formalized in statement only, as Fermat's Last Theorem is.

## Wikipedia's list of conjectures

Checked 2026-12-24.

- **What it is:** [one page](https://en.wikipedia.org/wiki/List_of_conjectures) with about 60 conjectures that were proved, with names and years, and 25 that were disproved.
- **License:** CC BY-SA 4.0, which ours does not fit. Only facts are stored: names, people, years and links. `robots.txt` allows articles and forbids the API, so the article is read.
- **Trap:** its lists of recent solutions name proofs that were announced weeks ago, some of them disputed or unchecked.

## Sources from the review of 2026-12-25

An outside reviewer suggested about 30 sources. Each was checked against the same three questions: do its terms and `robots.txt` allow us to read it, can the data be read, and does it say whether something is settled. All checked 2026-12-25.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [International Chronostratigraphic Chart](https://github.com/i-c-stratigraphy/chart) and [table of boundary points](https://stratigraphy.org/gssps/) (CC BY 4.0) | `ics-chart` | 111 ages, and periods before the Cambrian. 89 have an agreed start | The chart flags only boundaries marked at a place. Ten older ones are a number of years, and only the table calls them ratified |
| [Global Volcanism Program](https://volcano.si.edu) of the Smithsonian ([CC0 unless marked](https://volcano.si.edu/gvp_termsofuse.cfm)) | `smithsonian-volcanoes` | 1,206 volcanoes of the past 11,700 years with the kind of evidence. All get a page | Its web pages refuse programs. The web service it documents for them answers |
| [Pleiades](https://pleiades.stoa.org) (CC BY 3.0) | `pleiades` | 379 ancient places whose site is lost | "Unlocated" is also used for peoples, for things nobody looked for, and for bare names from an atlas |
| [UniProt](https://www.uniprot.org) (CC BY 4.0) | `uniprot` | Whether each of 20,429 human proteins is known to exist: 18,668 were seen, 1,172 have other evidence, 589 are predicted or doubtful | Its `robots.txt` closes the address that sends all of them at once, so the search is read in 41 pages. The family, the chromosome and the length sort the proteins into groups for the rings. What a protein does is not read, because much of it is about illness |
| [bbchallenge](https://wiki.bbchallenge.org/wiki/Holdouts_lists) (CC BY 4.0) | `busy-beaver` | 14 sizes of machine, with how many machines are undecided | Two sizes have a page from Formal Conjectures, joined in `curation/matches.yaml` |

**Closed to automated readers**, by `robots.txt` or by refusing them:

- **ClinicalTrials.gov** (its API), **ClinVar** (the NCBI file server), **ClinGen**, **Open Targets** (the EBI file server), **Catalogue of Life** (its API), **GBIF** (its website), **Wikidata** (queries and entity pages) and **OSF** with its preprints and registrations. ClinGen's verdicts reach us through GenCC.
- **Materials Project** needs a personal key and forbids scraping.

**Readable, and without a word on what is settled:**

- **USGS earthquakes, NOAA and NASA climate records, NIST's WebBook and constants, PubChem, the Protein Data Bank, planetary names and the Minor Planet Center.** Measurements and catalogs. The last two also could not be read in full. The earthquakes were looked at again on 2026-12-26: 2,129 of magnitude 5 or more in 2025. Each is a measured place, time and strength that nobody disputes, so none is a question. Old tsunamis differ, because their catalog says which are doubtful.
- **AEA RCT Registry.** Says whether a trial is running or finished, and not what it found.
- **openFDA.** Its list of approved drugs already gives us withdrawn brands. Reports of side effects are not verdicts.
- **Europe PMC.** A library of papers. We already use it to find lists of priorities.
- **Complexity Zoo.** A list of classes. It does not mark which questions about them are open.

**Already covered:**

- **NIST's post-quantum standards** come through `pqc-zoo` and `crypto-status`.
- **[Formalizing 100 theorems](https://www.cs.ru.nl/~freek/100/)** is contained in `thousand-theorems`. The Archive of Formal Proofs is described under "Read, and not used", and the Open Problem Garden has a section of its own.
- **OpenFrontiers.** 12,151 rows, 11,349 of them mathematics, mostly from lists we read at their source. It calls 5,591 "unassessed".

**Could be added, and waits:**

- **[PhilPapers Survey](https://survey2020.philpeople.org).** What philosophers think on about 100 questions. According to the reviewer its data is CC BY-NC, which does not fit our license. It needs permission.
- **bioRxiv, medRxiv and EarthArXiv for new papers.** Of 2,267 papers from December 2026, none named a problem we list. ChemRxiv was not measured. Finding papers by meaning would need a model to read each one.

## Sources from the second review of 2026-12-25

A second outside review suggested more sources, mostly for fields with little that is settled. They were checked like those above, all on 2026-12-25.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [US Preventive Services Task Force](https://uspstf.ahrq.gov/uspstf/topic_search_results?topic_status=P) ([may be reproduced unchanged, with credit](https://www.uspreventiveservicestaskforce.org/uspstf/recommendation-topics/copyright-notice)) | `uspstf` | Grades for screening, counseling and preventive medicines, one page for each group of people. A and B are confirmed, C is mixed, D is not found, and I is open. The question is whether the benefits outweigh the harms | Its API needs approval, so the pages are read, five seconds apart. A topic can grade two services for the same people. They share a page, or have none when the grades differ. The text of a recommendation is not kept, because some name doses |
| [Community Preventive Services Task Force](https://thecommunityguide.cdc.gov/media/pdf/cpstf-finding-lists/CPSTF-All-Findings-508.pdf) (public domain) | `community-guide` | 225 findings on what improves the health of a community, such as helmet laws and water fluoridation, as of November 2024. Copied once | **`thecommunityguide.org` now belongs to somebody else** and shows other content. The findings moved to [CDC Stacks](https://stacks.cdc.gov/collection_community_guide). |
| 43 reviews under CC BY, 25 of them from the Campbell Collaboration, found through Europe PMC | `policy-reviews` | 65 questions on energy, climate policy, nature, farming, road safety, crime and social policy. Copied once | Each quotes the sentence that decides it. "Insufficient" evidence is open. An effect is not found only when the review says that there is none, and "no clear effect" is no clear answer. Reviews of medicine, preprints and protocols are left out |
| [RTA List of Open Problems](https://www.cs.tau.ac.il/~nachum/rtaloop/) in rewriting (no license, no `robots.txt`) | `rtaloop` | 58 of 107 problems: those that can be answered with yes or no | Not kept up. Seven open entries have an answer, or part of one, in the comments on their own page, and one has it in a later paper, so they get no page. The rest are "listed as open", which says that we have not checked |
| [TLCA List of Open Problems](https://tlca.di.unito.it/opltlca/) in lambda calculus (no license) | `tlca` | 13 of 26 problems, chosen the same way | Last edited in 2014. Formulas are pictures with a description |

**Already covered:**

- **FLoRA and FReD**, **Retraction Watch** and the **US Department of Energy's** questions have adapters, or a weekly check through Crossref.
- **Formal Conjectures.** All of its collections are read, the Kourovka Notebook, MathOverflow, Hilbert's and the Millennium problems among them, with the links to Lean proofs. The small conjectures from OEIS stay out by choice.
- **IPCC.** Its ratings of risk come through `ipcc-embers`. Its terms do not allow the text of the reports to be copied in bulk.

**Not usable:**

- **[IEA](https://www.iea.org/terms/terms-of-use-for-non-cc-material).** Its general terms forbid databases made from its material, and the site turns away programs. Corrected on 2027-01-02: its guide to clean energy technology is under CC BY 4.0. See [the recheck](#sources-ruled-out-checked-again-2027-01-02). The tables of the yearly report are in since 2027-01-02, as `us-fish-stocks`.
- **NREL's Annual Technology Baseline.** Costs and performance, and no word on what is settled.
- **NICE.** Its free license holds for use in the United Kingdom only.
- **[3ie](https://3ieimpact.org/terms-of-use).** For noncommercial use only.
- **J-PAL.** No license is stated, so nothing may be copied without asking, and its conclusions are prose. See [the recheck](#sources-ruled-out-checked-again-2027-01-02).
- **WHO's living guidelines.** The platform that holds them, MAGICapp, turns away AI readers.
- **Epistemonikos.** A catalog of other people's reviews, without a verdict of its own. Its `robots.txt` closes the search.
- **PubPeer.** Comments, and not verdicts. A paper that is retracted reaches us through Retraction Watch.
- **[What Works Climate Solutions](https://www.pik-potsdam.de/en/output/projects/all/1145).** The project began in 2026 and has no data yet. Its first review, on energy at home, is in `policy-reviews`.
- **TCS questions on Stack Exchange.** `robots.txt` closes the whole site.

### Education

The owner asked for education on the same day, once it had a field of its own.

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [What Works Clearinghouse practice guides](https://ies.ed.gov/ncee/wwc/PracticeGuides) of the US Department of Education ([public domain](https://ies.ed.gov/ncee/wwc/PermissionsAndDisclaimers)) | `wwc-guides` | About 150 pieces of advice for teachers and schools. Strong evidence is confirmed, moderate evidence is a candidate, and minimal evidence is open | A guide that a newer one replaced stays on the site with a note, and gets no page. Our short word for what a guide is about is in the adapter. A new guide shows its full title instead |
| [What Works Clearinghouse program reviews](https://ies.ed.gov/ncee/wwc/StudyFindings) (the same) | `wwc-programs` | 468 ratings of 189 programs, one for each outcome. Copied once from the download of December 2026 | "Potentially positive" often rests on one study, so it is a candidate. "No discernible effects" means that no study found a clear effect, so it is no clear answer. The 405 entries without a study that counts have no rating and no page. The entries differ only by name, so they count in groups |
| 25 more reviews under CC BY, 20 of them from the Campbell Collaboration | `policy-reviews` | 29 questions, such as class size, homework and learning styles | The review on [centre-based early education](https://doi.org/10.1002/cl2.1363) is left out, because its verdicts differ by comparison and are of low certainty |
| Community Preventive Services Task Force | `community-guide` | Its 10 findings on schools, such as full-day kindergarten | |

**Not usable:** the [Teaching and Learning Toolkit](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit) of the Education Endowment Foundation turns away programs.

### Life and health, from the fourth review of 2026-12-26

A fourth outside review found that lists of species make up most of ecology, and links between genes and diseases most of medicine. So nothing of that kind was added here. These sources were chosen because they weigh evidence and say where an answer stands.

**Added. The last one is read monthly, the others were copied once:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| 120 reviews under CC BY, found through Europe PMC | `life-reviews` | 125 questions on farm animals, pets, plants, insects, birds, seas and what helps nature recover | Reviews here seldom grade their certainty. A pooled result that is statistically clear counts as an answer, as in `environment-reviews` |
| 149 more reviews under CC BY | `health-reviews` | 150 more questions on teeth, nursing, rehabilitation, sport, sleep, work and poisons | Most do not grade their certainty. Those give "some evidence" at most, and never a no |
| [Guidelines of the Departments of Veterans Affairs and Defense](https://www.healthquality.va.gov/) (public domain) | `va-dod-guidelines` | 727 recommendations from 28 guidelines. "Strong" ones settle a question, "weak" ones do not, and "neither for nor against" means too little evidence | The tables are in PDF files. Recommendations whose text did not come out whole were left out, and one that the file rates in two ways |
| [LiverTox](https://www.ncbi.nlm.nih.gov/books/NBK547852/) (free of copyright) | `livertox` | How likely a drug or herb is to harm the liver, for 1,070 of them | Copied are the ones that the FDA rates too and those with a known or likely harm. The rest would be hundreds of near-identical pages with one source |
| [DILIrank 2.0](https://www.fda.gov/science-research/liver-toxicity-knowledge-base-ltkb/drug-induced-liver-injury-rank-dilirank-20-dataset) of the FDA (public domain) | `fda-dilirank` | The same question for 958 drugs, on the pages of LiverTox | "Less concern" is about how bad the harm is, and not about whether it is real. "No concern", like the "unlikely cause" of LiverTox, is unlikely and not ruled out. Six drugs that one list calls harmless and the other a possible cause have no page, because no headline of ours would be fair to both |
| [US Fish and Wildlife Service, ECOS](https://ecos.fws.gov/ecp/report/species-delisted) (public domain, no `robots.txt`) | `esa-delistings` | 116 animals and plants that left the list of endangered species: 84 recovered and 32 died out | Some recovered in one region only, so the question names it. The roughly 2,400 species still on the list get no page, because that would be one more list of species |

**Not used:**

- **[DIISE](https://diise.islandconservation.org/)**, the database of animals removed from islands. No commercial use and no passing on.
- **CPIC**, on genes and drugs. Left out on 2026-12-26 because we thought its content was reserved. That was wrong: it is CC0. See [the recheck](#sources-ruled-out-checked-again-2027-01-02).
- **CDC.** Its site refuses programs.
- **FDA potential signals of serious risks.** Public domain, but nearly every entry only says that the FDA is evaluating it, and the outcome is free text that a program cannot sort safely.
- **NOAA stock status.** The official list comes in PDF files that change every quarter. The data behind it is also in Stock SMART, which a program can read. See [the recheck](#sources-ruled-out-checked-again-2027-01-02).
- **Moderate certainty that something does not work.** The headline would say "medium confidence" and not in which direction, so such results are left out.
- **396 medical practices that were reversed** (Herrera-Perez and others, 2019) are a source of their own, `medical-reversals`.

### Life and health, to cover more subjects, 2026-12-26

27 subjects of life and health fell short of the rule in [SPEC 6.5](SPEC.md). For 14 of them the pages were there already and only had to be filed under a second subject, by `parts-by-title.ts` or by an `also` in the names of a source.

**Added, all CC BY and copied once:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| 24 reviews, found through OpenAlex | `body-reviews` | 27 questions on aging, anatomy, exercise, behavior and the growing brain | No treatments and no risks of illness. Those belong to `health-reviews`, where only high certainty is an answer. A pooled result that is statistically clear counts here. A pooled result of no difference was left out, because it does not show that there is none |
| 19 more reviews | `life-reviews` | 19 questions on garden crops, food, useful microbes and fishing | The rules on sea turtles rest on records of one country's boats, and not on a pool of studies |
| One more review | `health-reviews` | Skin cancer after a kidney transplant, with high certainty | |
| Three papers with a box of open questions | `biology-questions` | 17 questions on the hypothalamus, the autonomic nerves and useful microbes | |

**Not used:** the results of trials at [ClinicalTrials.gov](https://clinicaltrials.gov/robots.txt), which an outside reviewer proposed the same day. Its `robots.txt` still keeps programs out of `/api/`. And a p-value below 0.05 for the main outcome says neither in which direction the result points nor whether the treatment helps, so a page about it would settle nothing.

### Life and health, from the review of 2026-12-27

An outside reviewer proposed the FDA's food recalls and nine papers under CC BY. Each paper is one study, and one study does not settle a question here. So for each we looked for a review that pools the studies on the same question.

**Added, all CC BY and copied once:** a [review on where the artery of the face ends](https://doi.org/10.1111/jocd.70431) in `body-reviews`, and in `health-reviews` one on [breastfeeding and high blood pressure](https://doi.org/10.1001/jamanetworkopen.2019.13401) and one on [electroconvulsive therapy and memory](https://doi.org/10.1192/bjp.2025.2). The last two do not grade their certainty, so they give "some evidence".

**Not used:**

- **[FDA food recalls](https://open.fda.gov/apis/food/enforcement/)** (CC0). Of 8,014 recalls, 7,550 are closed. Closed means that the firm has finished the recall, and not that somebody found out something. The reason is what was known on the first day: 35% of the closed recalls say "may", "possible" or the like, and about 44% are about a label, such as an allergen that it left out. Closed investigations of vehicles, in `recall-investigations`, differ, because there an office looked for a defect and found one. Grouping by cause would give a list of recalls and no question with an answer.
- **[Iodine for tomatoes](https://doi.org/10.1038/s41598-022-18301-w)**, **[a protein with two knots](https://doi.org/10.7554/elife.108823)**, **[fatty acids in mouse embryos](https://doi.org/10.3389/fcell.2025.1683028)** and **[microbes in bokashi compost](https://doi.org/10.1093/femsmc/xtag018)**, a pilot in six households. One study each, and no review under CC BY found.
- **[Arteries of the lip](https://doi.org/10.1016/j.jpra.2026.02.028)**, 30 halves of faces. A [review](https://doi.org/10.1007/s00266-026-06037-1) pools four studies, and no position of the artery is clearly the usual one.
- **[Software for reading age from DNA](https://doi.org/10.1093/bioinformatics/btag582)**. Which tool is best is a question for the laboratory. Whether marks on DNA show a person's age has a page.
- **[Electric shocks and memory in mice](https://doi.org/10.1002/hipo.70142)**. One study. The review on patients took its place.
- **[Breastfeeding and diabetes in China](https://doi.org/10.1136/bmjopen-2025-109377)**. This study of 280,000 women found no link. The review above pools four studies and found one. The review is older and does not count this study, so a page with its verdict alone would mislead.
- **[Training for cashiers](https://doi.org/10.1007/s00420-025-02132-z)**, one trial that 60 people finished. Whether ergonomic changes at work reduce pain has a page.

### Society and humanities, from the third review of 2026-12-26

A third outside review asked for more on society and the humanities, above all from sources that record answers. All were checked on 2026-12-26.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [CrimeSolutions](https://crimesolutions.ojp.gov) of the US National Institute of Justice ([public domain](https://www.justice.gov/legalpolicies)) | `crime-solutions` | 1,093 ratings of programs and practices against crime. Copied once | The site says that it is no longer updated. "Promising" often rests on one study, so it is a candidate. Two programs without a rating are left out, and so are practices that it rates twice for the same outcome |
| [Pathways to Work Evidence Clearinghouse](https://pathwaystowork.acf.gov) of the US Department of Health and Human Services (work of the US government) | `job-programs` | 379 ratings of what programs do for work, pay and benefits. Copied once from the download of October 2026 | "Supported" can rest on one study, so it is a candidate. "Not supported" means that the program "is unlikely to improve a given outcome", so it is unlikely. The 644 ratings of "insufficient evidence" have no page |
| [Title IV-E Prevention Services Clearinghouse](https://preventionservices.acf.hhs.gov) of the same department (work of the US government) | `family-programs` | 122 ratings of programs for families whose children might be taken into care. Copied once | "Supported" and "promising" are candidates. Of the programs that do not meet its criteria, only those are here whose studies count and found no good effect, which is no clear answer. The other 98 have no study that counts |
| [Youth Endowment Fund Toolkit](https://youthendowmentfund.org.uk/toolkit/) (no license stated, so facts and links only) | `youth-violence` | 44 ways to keep young people from violence, each with its effect and the quality of the evidence | Only evidence of quality 4 or 5 is confirmed. With quality 1 the Toolkit has "very low confidence", so the question is open |
| 37 more reviews under CC BY of the Campbell Collaboration, through Europe PMC | `policy-reviews` | 49 questions on homelessness, poverty, crime, extremism, schools and companies. Copied once | Each quotes the words that decide it |
| [Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data) of OpenBible.info (CC BY 4.0) | `bible-places` | About 930 places named in the Bible, with what atlases and dictionaries propose | It speaks of high confidence from a total of 500 votes, and we ask the same of its figure for today. Regions and cities that nobody looks for have no page, nor have names that are most likely no place |
| Open data of [the Met](https://github.com/metmuseum/openaccess) and the [National Gallery of Art](https://github.com/NationalGalleryOfArt/opendata) (CC0) | `museum-paintings` | 337 paintings that a museum gives to a painter with doubt, or no longer gives to them, and 229 works that a museum has moved from one named artist to another. Copied once | "Attributed to" is open, and "formerly attributed to" is answered with no. A change counts only when both names are single people and not two spellings of one. Where an album moved as a whole, three of its sheets have a page. Many paintings from Asia have no title in the file, and those are left out |
| [Reports of the Institute for Replication](https://zenodo.org/communities/i4r-reports) and its [table of papers in Psychological Science](https://zenodo.org/records/22713268) (CC BY 4.0) | `replication-reports` | 376 papers in economics, politics and psychology that other people calculated again. Copied once | No file holds the verdicts, so Claude read the summary of each report: the results held, held in part or with problems, or did not hold. Papers that FLoRA has already are left out. For eleven papers without a report, the table says whether the numbers could be calculated again |

The page on [The Polish Rider](https://whatssettled.com/p/P65290-did-rembrandt-paint-the-polish-rider) now says what the Frick Collection writes, and links the Rembrandt Database.

**Added on 2026-12-26 with a page per question:** the 441,663 single facts of [Grambank](https://github.com/grambank/grambank) (CC BY 4.0), each about one language. The 195 questions have pages, and the languages are listed on them.

**Already covered:** Grambank's test of rules of grammar comes through `grammar-universals`, and Pleiades, PeriodO and Itiner-e have adapters.

**Not usable:**

- **College of Policing toolkit.** The site turns away programs. CrimeSolutions covers the same ground.
- **Centre for Homelessness Impact.** Its terms forbid copying. Reviews of the Campbell Collaboration take its place.
- **Education Endowment Foundation, J-PAL, 3ie.** Not free to reuse. See [the recheck](#sources-ruled-out-checked-again-2027-01-02).
- **PhilPapers Survey.** It needs permission.
- **CLEAR of the US Department of Labor.** It rates studies, and not whether a program works.
- **What Works Centre for Local Economic Growth.** Its copyright notice forbids reproduction.
- **Bach Digital.** It answers programs with an error. The **Josquin Research Project** is for noncommercial use only.
- **Rembrandt Database.** Its documents are for noncommercial use, and it makes no attributions of its own. We link to it.
- **Replication Wiki** of the University of Göttingen. `robots.txt` closes the whole site.
- **World Atlas of Language Structures.** It could not be reached that day. It can be read, and is under CC BY 4.0. See [the recheck](#sources-ruled-out-checked-again-2027-01-02).

### Health and life sciences, from the third review of 2026-12-26

A third outside review asked for sources that record answers in medicine, health and biology, and not only questions. They were checked like those above, all on 2026-12-26.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| 94 reviews under CC BY, about 30 of them from Cochrane, found through Europe PMC | `health-reviews` | About 100 questions on treatments, prevention and care. High certainty gives a yes or a no, moderate certainty a rating, and very low certainty stays open. Low certainty gets no page | The Cochrane Library itself turns away AI readers. Its reviews under CC BY are open at Europe PMC |
| [2018 Physical Activity Guidelines Advisory Committee](https://odphp.health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines) (public domain) | `activity-guidelines` | 78 conclusions with the grade of the panel | A grade also stands for "no link". So the sentence of the panel is the statement that is rated, and not our question |
| [2025 Dietary Guidelines Advisory Committee](https://www.dietaryguidelines.gov/2025-advisory-committee-report) (public domain) | `dietary-guidelines` | 53 conclusions, the same way. It stands in for the USDA's own site of reviews, which refuses programs | "Grade not assignable" is open |
| [IPBES global assessment](https://zenodo.org/records/3553579) (CC BY 4.0) | `ipbes` | 31 statements on nature. "Well established" is high confidence, "established but incomplete" is medium | Newer assessments have other licenses |
| [EPA assessment of lead](https://www.epa.gov/isa/integrated-science-assessment-isa-lead) (public domain) | `epa-lead` | 47 verdicts on what lead does to people and nature | Its question on cancer is left to the pages below |
| [EPA IRIS](https://www.epa.gov/iris) (public domain) | `epa-iris` | 268 chemicals, by the newest cancer rating of each. "Not enough data" is open, "not likely" is refuted | Four editions of the rules, each with its own words. The search pages forbid programs, and the export on epa.gov does not |
| [Report on Carcinogens](https://ntp.niehs.nih.gov/whatwestudy/assessments/cancer/roc) (public domain) | `ntp-carcinogens` | 256 substances, known or expected to cause cancer. They share pages with the EPA's | The list is a PDF |
| [EU Register of Health Claims](https://ec.europa.eu/food/food-feed-portal/screen/health-claims/eu-register) (CC BY 4.0) | `eu-health-claims` | About 1,100 questions such as whether calcium helps maintain bones. An allowed claim is approved. A refused one is rejected, only where the evidence was the reason | Claims refused for other reasons, such as ones about losing weight fast, say nothing about truth. Conditions of use hold doses and are dropped |
| [European Medicines Agency](https://www.ema.europa.eu/en/medicines) (reuse with credit) | `ema-decisions` | Conditional approvals, what became of them, and refusals | The list only drops the mark once an approval is a standard one, so we remember who had it. Approvals in "exceptional circumstances" are another thing and stay out. A refusal keeps its row when the medicine is approved years later, as with nine of 70, so both dates are on the page |
| [ClinGen Evidence Repository](https://erepo.clinicalgenome.org/evrepo/) (CC0) | `clingen-variants` | About 14,200 changes in genes, judged by panels. It stands in for ClinVar, whose site forbids programs | The server needs over three minutes for the file, so a source can now ask for more time (`timeoutMs`) |
| [IOC World Bird List](https://www.worldbirdnames.org/) 15.2, comparison with AviList, Clements and BirdLife (CC BY 3.0) | `bird-lists` | 11,556 birds. The four lists do not agree on 737 | The sites of AviList and Clements refuse programs, and this file holds what they say |
| [World Register of Marine Species](https://www.marinespecies.org/) (CC BY) | `marine-species` | About 2,300 sharks, rays, ghost sharks, squids and octopuses. Names under inquiry are open, doubtful ones disputed | It does not want the whole list passed on, so only these groups are copied. Mere synonyms get no page |

**Not usable:**

- **IARC Monographs.** All rights reserved, for noncommercial use only.
- **AHRQ Effective Health Care**, **USDA's evidence reviews**, **James Lind Alliance** and **NIHR.** They refuse programs. The alliance's top tens that appeared in papers under CC BY are in `priority-lists`.
- **Conservation Evidence.** For noncommercial use only, and it turns away AI readers.
- **NICE** and **Epistemonikos.** See the second review above.
- **ClinVar** and **ClinicalTrials.gov.** The first is closed to programs. A registered trial says that somebody looks, and not what is settled.
- **PEDro.** It rates the methods of trials and has no verdict on a treatment.
- **IUCN Red List.** It turns away AI readers.
- **California's Proposition 65 list**, **ECHA** and Australia's **TGA.** They refuse programs.
- **American Ornithological Society.** States no terms. Its choices show in the lists above.
- **Reproducibility Project: Cancer Biology.** Its data sits on OSF, which refuses programs. Its results reach us through FLoRA.

**A second list, checked the same day:**

- **[CIViC](https://civicdb.org) (CC0), adapter `civic`.** About 200 questions on what a change in a gene means for a cancer: whether it helps to cause it, helps to diagnose it, or makes a drug work. The scale of the American cancer and pathology societies gives the verdict: Tier I is supported, Tier II has some evidence. Entries that the editors flagged are left out. Many entries hold only under conditions, so the page quotes their sentence.
- **[WoRMS through GBIF](https://www.gbif.org/dataset/2d59e5db-57ad-41ff-97d6-11f5fb264527) (CC BY 4.0), adapter `marine-names`.** GBIF holds 409,434 accepted marine species, 4,094 doubtful ones and 305,092 other names. Only two parts get a page: names that WoRMS doubts, and animals that WoRMS and ITIS do not agree on. Copied once. Two names are taken for one animal only when both lists have the same name with the same author and year. A replaced or misspelled name is no dispute. Birds and mammals have lists of their own.
- **All marine families, adapter `marine-families`, added on 2026-12-26.** The [terms of the register](https://www.marinespecies.org/about.php) do not let anyone pass on all of it without written agreement. So each of the 7,296 families has a page with a count of its species and only the names in doubt.
- **How to read GBIF:** its search hangs when a page starts beyond about 10,000 results, so ask group by group. The register's own archive is marked as restricted to GBIF.
- **ClinGen's gene validity file:** not used. `robots.txt` of its site closes it to programs. GenCC already gives us the same verdicts: of 2,406 definitive or refuted links, 9 were missing on 2026-12-26, and most of those were new that month.

### Mathematics and computing subjects that fell short, from the fifth review of 2026-12-26

On that day 47 of 91 subjects in mathematics and computing were well covered. Most of the rest lacked settled findings, or had problems that stood only under a broader subject.

| Source | Terms | What we take |
| --- | --- | --- |
| 42 papers under CC BY, found through Europe PMC and arXiv | CC BY | 42 findings on networks, chips, graphics, screens, signals and AI, added to `computing-reviews` |
| [ReScience C](https://rescience.github.io/) | CC BY 4.0 | 16 more papers, most of them on machine learning, added to `rebuilt-models` |

**Not covered, and why:**

- **Mathematics of biology** (class 92) had open questions and almost no settled ones, because its named theorems stand under other classes. Nine settled ones came a day later, see [the review of 2026-12-27](#mathematics-and-computing-from-the-review-of-2026-12-27).
- **Cryptography** had no open questions, because its sources list broken and unbroken schemes, and "no attack is known" is not an open question. Six came later that day from the [Olympiad in Cryptography](https://arxiv.org/abs/2310.05641), whose papers of 2021 to 2023 are under CC BY and say which of its problems stay unsolved. Those that were solved in part are left out. Its older papers do not allow copies.

### Computing sources from the list of 2026-12-26

A second reviewer sent 23 sources that day. Six are on computing and proofs. The others are with their own fields.

| Source | Terms | What we take |
| --- | --- | --- |
| [Termination Competition 2025](https://doi.org/10.5281/zenodo.17076326) | CC BY 4.0 | 88 collections of rewriting systems, each on one page. A system counts as settled when a second program checked the proof |
| [VNN-COMP 2026](https://github.com/VNN-COMP/vnncomp2026_results) | MIT. The [report](https://arxiv.org/abs/2611.24114) is read for facts only | 19 sets of checks on neural networks: how many were proved safe, shown to fail or left without an answer |
| [HOL Light](https://github.com/jrh13/hol-light) | BSD | Six named theorems on Fourier series that `thousand-theorems` does not list for it |

**Traps:**

- **"No answer" in a competition is not "open".** Each program had limited time, one minute in the Termination Competition. Its pages say so, and that an answer may exist elsewhere.
- **Collections without a single answer have no page,** and neither do those with fewer than five systems.
- **Some sets of VNN-COMP only test the programs.** SAT ReLU has answers that were known in advance, SoundnessBench hides failures on purpose, Relusplitter rewrites older cases, and TLL Verify Bench compares two kinds of programs. The report does not describe seven more. None of them has a page.
- **Three sets left out the easy cases first,** and their pages say so.

**Looked at and not used:**

- **SV-COMP** stays out, as in three reviews before. The authors of a task state the right answer before the contest, so its results measure the programs.
- **ARC-AGI-2** is a set of puzzles with known answers. Nothing about them is unknown. How well AI solves them belongs to the scores of AI models, and each score is one maker's or one outside run.
- **MLPerf** lists how fast the products of vendors train and run models. The vendors send in the numbers, and each round replaces the last.

### Mathematics and computing, from the review of 2026-12-27

A reviewer named 18 papers and two collections for these subjects. We read every paper, and looked up each in Crossref for corrections and retractions.

**Added:**

| Source | Adapter | Terms | What we take |
| --- | --- | --- | --- |
| 7 papers | `settled-debates` | CC BY | Nine questions of mathematical biology, such as whether designing RNA is NP-hard. A later paper by other authors says how each was settled, and the page shows its sentence |
| [Mathematical Components](https://github.com/math-comp/math-comp) and its [odd order proof](https://github.com/math-comp/odd-order) | `math-comp` | CeCILL-B, names and links only | 26 named theorems proved in Rocq. 22 have a page already and get one more proof. Four of those had no computer-checked proof on record: Burnside's theorem, Feit–Thompson, Frobenius reciprocity and Hilbert's theorem 90 |

**Not used:**

- **The rest of Mathematical Components.** The three files that the review names hold 518 lemmas and no named theorem. They are basic rules of rings and lattices, such as "x · (−y) = −(x · y)", and we list Mathlib, which covers the same ground, by topic. The library has about 15,400 lemmas in all.
- **[Lichess puzzles](https://database.lichess.org/#puzzles)** (CC0). A program finds the answer first, and the puzzle is made from it. Nobody asks whether White has a mate in one in a given position, so 915,293 such pages would settle nothing. This is the reason that SV-COMP is out.
- **Five papers on models of biology** (PMC12011307, PMC12739142, PMC13408888, PMC10814816, PMC11245555). Each builds a model and works out when it is stable. The question and the answer come from the same paper, and hold for that model only.
- **[A sharp Trudinger type inequality](https://doi.org/10.1186/s13660-017-1522-9)** (PMC5630660). Retracted by the journal in 2019.
- **Five other papers on mathematics** (PMC12397156, PMC12953273, PMC11543730, PMC8985966, PMC6294183). Three prove a result that no other source reports, the one on K-theory gives a bound and not the size, and the one on differential equations presents a method.
- **Seven papers on computing** (PMC13898700, PMC12888700, PMC13120500, PMC13475784, PMC13581499, PMC11649951, PMC11996211). Three present or model a method of the authors or rank programs on one set of plants. The others are one experiment each: six genes in three antibody models, 200 people and screenshots, 100 patients and a walking robot, 20 questions to ChatGPT. One finding does not settle a question.

### Planning, software and forecasts, from the fourth review of 2026-12-26

Checked 2026-12-26. The review asked for decision science, software verification, data and search, computing in science, and forecasting. Sources that record answers came first.

| Source | Terms | What it gives |
| --- | --- | --- |
| [PSPLIB](https://www.om-db.wi.tum.de/psplib/) | No license stated. Facts only | 2,040 projects in 204 sets of ten. A set is settled when the best plan of all ten is known |
| [QAPLIB](https://coral.ise.lehigh.edu/data-sets/qaplib/) | No license stated. Facts only | 134 layouts, 102 of them with a proof that nothing is cheaper |
| [SteinLib](http://steinlib.zib.de/) | No license stated. Facts only | 1,194 networks in 43 sets |
| [Complexity results for scheduling](http://www2.informatik.uni-osnabrueck.de/knust/class/) | No license stated. Facts only | 373 kinds of schedules: 110 with a fast method, 133 without, 130 open |
| [Verify Rust Standard Library](https://model-checking.github.io/verify-rust-std/) | Apache 2.0 or MIT | 31 parts of the library, about ten of them proved |
| [Archive of Formal Proofs](https://www.isa-afp.org/) | BSD or LGPL, by entry | 78 well-known methods and programs with a checked proof |
| [seL4](https://docs.sel4.systems/projects/sel4/verified-configurations.html) | Facts only | What is proved of an operating system kernel, and what is not yet |
| [Long Bets](https://longbets.org/bets/) | No terms stated. Facts only: who bet, the years and who won. The questions are ours | 48 bets, read once a month, so an answer comes by itself |
| [ReScience C](https://rescience.github.io/) | CC BY 4.0 | 58 papers that built or ran a computer model again |
| 70 papers under CC BY, found through [OpenAlex](https://openalex.org) | CC BY | 74 findings, added to `computing-reviews` |

**Traps:**

- **The three old tables do not change.** QAPLIB, SteinLib and the scheduling tables are copied, and an open entry says "Listed as open by", because newer papers may have solved it.
- **An open bet is not a forecast of ours.** Bets on sport, shares and elections are left out.
- **"Proved correct" covers the method and the stated property,** and not each program that uses the method.
- **The scheduling tables are served without encryption,** so the record links the page of the department, and the table is a second link.

**Looked at and not used:**

- **RobinX** (sports timetables) answers with an error for its robots.txt, which we read as a no.
- **CVRPLIB** (delivery routes) is for research use only.
- **SV-COMP and the hardware checking contest** test the tools. The answers are known in advance.
- **QPLIB** overlaps with MINLPLib. **SNDlib** shows its results only through a program in the page.
- **Metaculus and Manifold** do not allow their questions to be copied into another collection without permission.
- **The other papers of ReScience C,** about 135, are not read yet. They can be added to `rebuilt-models` in the same form.

### Mathematics and computing, from the third review of 2026-12-26

The part of the same review on mathematics and computing was checked the same day. Lists that record answers came first, because more open questions alone would lower the share that is settled.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [MIPLIB](https://miplib.zib.de) (no license stated, no `robots.txt`; facts only) | `miplib` | 1,065 planning problems with whole numbers. "Easy" and "hard" are both solved, "open" is not | "Easy" and "hard" are about the time a computer needs, and not about whether the answer is known. A star on a value marks one that is not proved |
| [MINLPLib](https://www.minlplib.org) (CC BY 4.0) | `minlplib` | 1,615 planning problems with curved formulas | A problem counts as solved when at least three programs claim the same result. The page of each says so. The table separates with semicolons |
| [JSPLib and FJSPLib](https://scheduleopt.github.io/benchmarks/) (CC BY-SA 4.0; facts only) | `scheduling-benchmarks` | 828 workshop schedules, with the day on which each was settled | January 1 stands for a year when nothing more is known |
| [Traveling Salesman Problem at Waterloo](https://www.math.uwaterloo.ca/tsp/) (no license stated; facts only) | `salesman-tours` | 156 round trips, such as every pub in the United Kingdom | Eight have a page of their own and are copied in `tours.ts` |
| [KnotInfo](https://knotinfo.org) (no license stated; facts only) | `knotinfo` | How many passes undo each of the 2,977 knots of up to 12 crossings. Known for 2,355 | `robots.txt` closes the pages of single knots and points to the download. That is 27 MB, so the columns we need were copied once, from the version of 2026-12-13. The knots of 13 crossings are left out |
| Wikipedia on [Ramsey numbers](https://en.wikipedia.org/wiki/Ramsey's_theorem), [sorting networks](https://en.wikipedia.org/wiki/Sorting_network), [Golomb rulers](https://en.wikipedia.org/wiki/Golomb_ruler) and [kissing numbers](https://en.wikipedia.org/wiki/Kissing_number) (facts only) | `exact-numbers` | 114 numbers, 49 of them known exactly | Each table is laid out in its own way |
| 22 papers under CC BY, found through Europe PMC | `computing-reviews` | 29 findings on AI, robots, forecasting and statistics. Copied once | Most pool the studies of others. A few compare methods on many sets of data. Medicine is left out. They stand under statistics, education and psychology, because the statuses of AI are made for test scores and not for what people do with it |

**Not used:**

- **[HELM](https://crfm.stanford.edu/helm/)** of Stanford. It can be read, but it asks its questions in its own way, with its own limits on the length of an answer. Of 28 models that could be matched on MMLU, about 24 score lower than their makers report, so our pages would say that a check failed where only the test differs.
- **[SV-COMP](https://sv-comp.sosy-lab.org).** The authors of its tasks know in advance whether each program is correct. It measures tools and settles no question. Its `robots.txt` closes the logs.
- **[TPTP](https://tptp.org).** The first 803 MB of the library, about 26,700 files, hold 35 problems marked "Open". Most are of interest only to makers of provers, and two of the rest, Goldbach and Collatz, have pages. The solved ones are exercises for provers. "Unknown" there means that no program has solved it, and people may have.
- **[CVRPLIB](http://vrp.galgos.inf.puc-rio.br).** Best known delivery routes. Its terms allow research use only.
- **The Institute for Replication** was checked with the sources on society.

### Proof libraries and results found with AI

Checked 2026-12-26, from a second list of suggestions. The proof libraries hold far more lemmas than questions that a reader would look for, so only the theorems with a name of their own get a page. A theorem that already has a page gets the proof as one more source.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [Mathlib](https://github.com/leanprover-community/mathlib4) (Apache 2.0) | `mathlib` | 355 named theorems proved in Lean, 149 of them on a new page | A theorem that Mathlib describes by name may be a special case of the famous one. The choice was made by hand, and the links were checked against the documentation. Pages are matched by Mathlib's own Wikidata numbers, because two theorems can share a name, such as the two of Liouville |
| [Metamath](https://us.metamath.org) (`set.mm`, CC0) | `metamath` | 76 named theorems, 28 of them on a new page | Theorems in the "mathboxes" of single authors are not used |
| [Archive of Formal Proofs](https://www.isa-afp.org) (BSD or LGPL, by entry; titles and links only) | `isabelle-afp` | 126 named theorems, 56 of them on a new page | An entry can cover a part of the theorem in its title |
| [VibeMathed](https://vibemathed.com) (CC BY 4.0 for its own classifications, [not for the statements](https://vibemathed.com/data-license)) | `vibemathed` | 176 results that people and AI models found, each checked by an expert, by Lean or by the site. 74 are on a new page | It has 1,546 entries, and most are candidates that nobody checked. Those are only counted, on `/ai`, and give no page or status. "Proved" can stand for "solved" where the answer to a problem of Erdős was no |

The first three share a parser, `defineProofLibrary`, and were copied once, because a proof that a computer has checked stays checked. The sentences on the new pages are ours.

**Not used:**

- **The rest of the libraries.** On that day Mathlib had 196,105 theorems and lemmas, `set.mm` had 48,756 proofs, and the Archive had about 325,000 lemmas, 8,317 of them called a theorem and given a name.
- **All of Mathlib, by topic, added on 2026-12-26 as `mathlib-topics`.** 5,904 files on mathematics have at least five results, and each has a page that lists them, 187,831 in all. Files about the proof assistant itself are left out. The rest of `set.mm` and of the Archive stays out: `set.mm` mostly proves the same basics again.
- **SV-COMP 2025.** The results are CC BY 4.0. The reason above still holds: the authors of a task state the right answer before any tool runs, so the 28,990 correct answers say how good the tools are.

## Settled questions outside mathematics

Checked 2026-12-24. Wikipedia, CC BY-SA 4.0, so only names, people, years and links are stored.

| Page | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [Unsolved problems in physics](https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_physics) | `solved-physics` | 17 puzzles solved in the past 30 years | It lists some answers within a year or so of their paper |
| [Superseded theories in science](https://en.wikipedia.org/wiki/Superseded_theories_in_science) | `discarded-theories` | About 60 theories in biology, chemistry, physics, astronomy, geography, geology, psychology and medicine | Some entries are people, treatments or ideas still in use |
| [Decipherment](https://en.wikipedia.org/wiki/Decipherment) | `deciphered-scripts` | 24 scripts, with who read them and when | Linear Elamite (2022) is still argued about |
| [Solved game](https://en.wikipedia.org/wiki/Solved_game) | `solved-games` | 28 games | Othello is listed, and called contested in the same entry |

**Nothing usable found:**

- **Astronomy, chemistry, neuroscience, computer science, statistics, economics and fair division.** Wikipedia's lists of unsolved problems in these have no section for solved ones.
- **Economics, business, decision sciences, social sciences, environment, agriculture, materials, neuroscience and pharmacology.** No list of settled questions was found. Their pages keep the status that repeat studies, assessments and registries give.
- **Cryptography.** Its pages already say what is broken or approved.
- **[Common misconceptions](https://en.wikipedia.org/wiki/List_of_common_misconceptions_about_science,_technology,_and_mathematics).** Each entry is a sentence without a name, and its text may not be copied under our license.

## Open questions outside mathematics

Checked 2026-12-24. Wikipedia is CC BY-SA 4.0, so only the name of an entry and links are stored, and the questions on our pages are in our own words.

| Page | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| Wikipedia's lists of unsolved problems in [physics](https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_physics), astronomy, biology, neuroscience, chemistry, geoscience, economics, statistics and information theory | `open-questions` | About 230 questions | Many entries are whole areas of research, which nobody could call solved. Only those in `names.ts` get a page |
| [Philosophical problems](https://en.wikipedia.org/wiki/List_of_philosophical_problems) | `open-questions` | About 20 questions | The article does not call each one unsolved, so the page repeats its own words, "philosophical problem" |
| [Undeciphered writing systems](https://en.wikipedia.org/wiki/Undeciphered_writing_systems) | `open-questions` | About 20 scripts | Some are partly read, and some may not be writing |
| [Unsolved historical mysteries](https://en.wikipedia.org/wiki/List_of_unsolved_historical_mysteries_and_proposed_explanations) | `open-questions` | About 17 questions | Rumors and crimes against people of our time are left out |
| Wikipedia's list of unsolved problems in [mathematics](https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_mathematics) and its article on the [Langlands program](https://en.wikipedia.org/wiki/Langlands_program) | `open-questions` | 3 questions | Only what the proof claimed in [constantterm/gln](https://github.com/constantterm/gln) covers in full. Left out: the Fontaine–Mazur and section conjectures (claimed in part) and the p-curvature conjecture (not named in its README). Other sources cover the rest of the list |
| [Computer science](https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_computer_science), and the category of the same name | `computing-questions` | 39 problems, such as P versus PSPACE and the unique games conjecture | About ten more have a page from another source, such as P versus NP, factoring and graph isomorphism. Those are left out by hand in `names.ts` |
| [Foundational Challenges in Assuring Alignment and Safety of Large Language Models](https://arxiv.org/abs/2404.09932) (CC BY 4.0) | `priority-lists` | 78 of its more than 200 research questions, in its words | Many need the text around them to make sense, and several ask what a government should do. A question of 2024 may have an answer by now, as with every list |
| Lists of research priorities in 76 papers and reports under CC BY, most of them found through [Europe PMC](https://europepmc.org) | `priority-lists` | 1,576 questions that patients, clinicians or scientists agreed on, in their words: most of medicine, ecology, pollution, biofilms, veterinary medicine | A copy of finished papers, so nothing needs upkeep. Questions that a stranger could not follow were left out, and ten about doses are held back. The site of the [James Lind Alliance](https://www.jla.nihr.ac.uk) itself refuses automated readers. Some papers print their list only as a picture |
| [Areas of Research Interest](https://ari.org.uk) of UK public bodies (Open Government Licence 3.0) | `uk-research-questions` | About 500 questions in the words of who asked: justice, education, economics, environment, culture | 5,092 questions, and most are about the work of one office. Only live ones since 2023 that a stranger understands and a study could answer get a page. The rules are in `questions.ts` |

An entry that its article drops loses its position on the next weekly run. A new entry waits until somebody words it, and nothing breaks until then.

**Nothing usable found:**

- **Medicine.** Wikipedia's list names areas such as cancer and hardly any question.
- **[NASA's gaps in what is known about health in space](https://humanresearchroadmap.nasa.gov/Gaps/).** 174 entries. Its robots.txt answers with an error, which counts as no. Most entries are tasks for engineers, and "closed" can also mean handed to another office.
- **Dentistry, energy, engineering and chemical engineering.** They had no list here. Deeper searches on 2026-12-25 found lists for all four, below.
- **Fair division.** Mostly problems of mathematics that have a page already.

### Astronomy

Checked 2026-12-25.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| [Fermi LAT 16-year source list](https://fermi.gsfc.nasa.gov/ssc/data/access/lat/psc/) (FL16Y) | `fermi-lat` | [Free to use with an acknowledgment](https://fermi.gsfc.nasa.gov/ssc/data/policy/) | 7,220 gamma-ray sources: 452 identified, 4,654 near a likely object, 2,114 unexplained | An early version of the fifth catalog. Pages go by the name in the fourth, which the list repeats, so they survive the next release. Capitals in the class mean "identified", and `UNK` in capitals still means that nobody knows what the object is |
| [Sentry](https://cneos.jpl.nasa.gov/sentry/), by [its interface for programs](https://ssd-api.jpl.nasa.gov/doc/sentry.html) | `nasa-sentry` | Work of the US government | 2,282 asteroids with a chance to hit Earth, and 3,623 removed with the day | A removed one has only its number, so the seven numbered ones have their names in `index.ts` |
| Wikipedia's [list](https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_astronomy) and [category](https://en.wikipedia.org/wiki/Category:Unsolved_problems_in_astronomy) of unsolved problems in astronomy | `open-questions` | CC BY-SA 4.0, names and links only | 30 more questions, such as odd radio circles and lunar swirls | The category still holds riddles that have been solved, such as the signal BLC1 |
| Papers on open questions about [Titan](https://arxiv.org/abs/2501.00971), [massive stars](https://arxiv.org/abs/2209.04165), [the Solar System](https://arxiv.org/abs/2211.04474), [Uranus](https://arxiv.org/abs/2401.08900) and [primordial black holes](https://arxiv.org/abs/2403.02907) | `priority-lists` | CC BY 4.0 | 55 questions in the words of the authors | Many lists of this kind have a license that forbids quoting |
| 336 papers on arXiv or in journals, found by a search on 2026-12-25 | `astronomy-questions` | CC BY 3.0 or 4.0, named in each file | 447 questions: galaxies and their black holes, stars and the Sun, cosmology, planets and life beyond Earth. 167 in the words of the papers, 280 in ours | A paper on one object may settle the question it opens with, so the end of each summary was read too |

**How `astronomy-questions` was made.** [DataCite](https://api.datacite.org) gives the license and the summary of each paper on arXiv, and the [open bucket](https://registry.opendata.aws/ncbi-pmc/) of PubMed Central gives the text of papers in journals. A script read about 4,200 summaries and 3,000 papers under CC BY, and Claude chose. Where a paper asks a question, the page quotes it. Where it only says that something is open, the question is ours and its sentence stands beside it. Formulas in a sentence are written as plain characters. The file was copied once, so nothing needs upkeep. The key of a page holds the place of the question in its paper, so never renumber them.

Left out: questions that the paper answers itself, those that have a page already, such as the Hubble tension, and theories that only their author holds.

**Looked at and not used:**

- **The two US decadal surveys,** which hold the best-known lists of questions in astronomy and planetary science. The National Academies keep the copyright.
- **[NASA's science gaps for exoplanets](https://arxiv.org/abs/2507.18665).** CC BY-NC-SA, which does not fit our license.
- **[Goals of NASA's Mars program](https://science.nasa.gov/wp-content/uploads/2026/10/mep-science-objectives-2026b.pdf).** Areas of work. The one clear question, life on Mars, has a page.
- **[UK astronomy roadmap](https://arxiv.org/abs/2301.05457).** CC BY, but its questions are quoted from a European roadmap whose license was not found.
- **TeVCat.** Its `robots.txt` answers with reservations about reuse, and Fermi covers the same kind of source.

### Energy and engineering

Checked 2026-12-25. Each list was copied once, so nothing needs upkeep, and each page names the date of its list. Every question is in the words of its source, unless the table is followed by a note that says otherwise. A subject before a colon is ours, and square brackets replace an abbreviation.

| List | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| [2026 Civil Space Shortfalls](https://www.nasa.gov/wp-content/uploads/2026/03/2026-civil-space-shortfalls.pdf), NASA, 12 January 2026 | `nasa-shortfalls` | Work of the US government. [NASA's guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) call its content generally free of copyright in the US, for non-commercial use | 134 of 182 needs, such as flying on Titan. Left out: the health of crews, and what only NASA's offices can settle, such as launch schedules and suppliers |
| [Summaries of 13 workshops](https://science.osti.gov/bes/Community-Resources/Reports) of the US Department of Energy, 2017 to 2026 | `doe-key-questions` | [Government information on its sites is in the public domain](https://www.energy.gov/web-policies) | 57 "key questions": batteries, reactors, hydrogen, manufacturing, chips, and some for chemistry, materials and environment |
| [Research agenda of the European Academy of Wind Energy](https://doi.org/10.5194/wes-1-1-2016), 2016 | `priority-lists` | CC BY 3.0 | 48 questions |
| [100 questions on renewable energy and society](https://doi.org/10.5281/zenodo.7716469), 2020 | `priority-lists` | CC BY 4.0 on Zenodo. The later article is CC BY-NC-ND, so it is not the one we quote | 55 questions |
| [100 questions on hydropeaking](https://doi.org/10.1016/j.rser.2023.113729), 2023 | `priority-lists` | CC BY 4.0, read from an author's repository | 93 questions. Those about electricity are filed under energy, and those about rivers under water science |
| [100 questions on energy efficiency](https://doi.org/10.1057/s41599-022-01243-z), 2022 | `priority-lists` | CC BY 4.0 | Its 65 questions were here before, under environmental policy. OpenAlex files the paper under energy, and so do we now |
| [Research needs for cement and concrete](https://doi.org/10.21809/rilemtechlett.2022.165), 2023 | `priority-lists` | CC BY 4.0 | 22 of 30. The paper calls them questions and words them as things to do |
| [Ten open questions about laser-made ripples](https://doi.org/10.3390/nano11123326), 2021 | `priority-lists` | CC BY 4.0 | 7 questions |

| 180 papers, found through [Europe PMC](https://europepmc.org), OpenAlex and arXiv, most of them reviews | `engineering-questions` | CC BY 2.0 to 4.0, named in each file | 206 questions: 33 on renewable energy, 27 on structures and roads, 25 on power grids and batteries, 21 on manufacturing, 20 on devices for the body, 16 on electronics, 15 on machines, 10 each on buildings and on the strength of materials, and some on aircraft, ships, vehicles, fuels and safety |
| [Tests of building technology](https://www.gsa.gov/governmentwide-initiatives/federal-highperformance-buildings/highperformance-building-clearinghouse/emerging-technology-evaluations) of the US General Services Administration | `engineering-answers` | Work of the US government | 48 tests in its buildings, 45 that found what was hoped for and 3 with mixed results. Left out: guides, and tests whose page gives no result |
| [A Prioritization of Generic Safety Issues](https://www.osti.gov/servlets/purl/1255445), US Nuclear Regulatory Commission, June 1996 | `engineering-answers` | Work of the US government | 83 issues that it resolved, with or without new rules. The names in the scan have slips, so they were corrected by hand |
| [Centennial Challenges](https://www.nasa.gov/prizes-challenges-and-crowdsourcing/centennial-challenges/winners/) of NASA | `engineering-answers` | Work of the US government | 8 prizes whose goal can be put as a question and that were won |

The papers of `engineering-questions` were read on 2026-12-25: about 14,000 under CC BY by program, and the sentences that call something open by Claude. The questions are ours, and each page shows the sentence of its paper. Questions that the paper goes on to answer were left out. The key of a page holds the place of the question in its paper, so never renumber them.

The other lists do not say when a question is settled. Only `engineering-answers` does.

**Looked at and not used:**

- **[One hundred grand challenges in petroleum science](https://doi.org/10.1016/j.petsci.2026.06.013)** (CC BY 4.0). ScienceDirect's robots.txt refuses readers it does not name, and the other copy found, at SciOpen, shows only the abstract.
- **[100 questions on smart energy use](https://doi.org/10.1016/j.jclepro.2023.137946).** The article is CC BY and does not print the questions. No license was found for the report that does.
- **[Technical targets of the Department of Energy](https://www.energy.gov/eere/fuelcells/doe-technical-targets-hydrogen-production-electrolysis/)**, such as the cost of an electrolyzer. Public domain, and they would show what was reached. But the values are from 2022, and whether a target was met would be our own judgment.
- **NASA's 187 shortfalls of 2024.** The list of 2026 replaces them.
- **Ten questions concerning …**, a series in the journal Building and Environment. Its papers answer their questions.
- **Papers named "grand challenges".** Most describe areas of work and ask no question that could be settled.
- **Nuclear safety issues that came back.** The cooling pumps' sumps, hydrogen, earthquakes, floods, loss of all power, spent fuel pools and steam generator tubes were resolved by 1996 and taken up again later. The same report ranks others as low priority or dropped, which does not settle them.
- **The commission's own website** and the highway research of the US Department of Transportation refuse automated readers. The clearinghouse for crash safety measures sends an incomplete certificate, so `road-safety` holds a copy that was read once with the missing part added and checked.
- **NASA's five prizes that nobody won**, such as the one for oxygen from moon soil. They ended years ago, and some of the goals have been reached since.
- **UK public bodies.** Of their live questions, one about energy stands on its own.
- **Chemical engineering.** The workshops on catalysts, plastics and carbon removal have 14 questions, filed under chemistry, materials and environment. A later search found enough elsewhere, see [Chemistry, by branch](#chemistry-by-branch).

### Chemistry, by branch

Checked 2026-12-25, to fill the branches that had few pages. About 5,000 articles under CC BY were searched by program for questions and for sentences that call something open, and the results were picked by reading them.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| 115 papers, found through [Europe PMC](https://europepmc.org) and [Frontiers](https://www.frontiersin.org). 25 are from the series "Open questions" of [Communications Chemistry](https://www.nature.com/commschem/) | `chemistry-questions` | CC BY 2.0 to 4.0, named in each file | 232 questions, 60 of them on chemical engineering | Many papers call something open and do not word it as a question. Then the question is ours, and the page shows the sentence of the paper |
| Wikipedia's lists of [misidentified elements](https://en.wikipedia.org/wiki/List_of_misidentified_chemical_elements) and of [molecules in space](https://en.wikipedia.org/wiki/List_of_interstellar_and_circumstellar_molecules), the part that is unconfirmed | `chemistry-lists` | CC BY-SA 4.0, names, years and links only | 38 elements that were none, and 15 molecules that somebody may have seen | Some rows are placeholders or old names of real elements. They are left out by name. Phosphine was confirmed since |

A paper of new research often calls a question open and then answers it. Such a question was left out, unless the paper says so at its end or only in passing.

**Looked at and not used:**

- **Unsolved Problems in Chemical Engineering**, a report of Ohio State University from 2004. It may be copied for non-commercial use only.
- **Lists of unsolved questions in Spectroscopy magazine.** All rights reserved.
- **Wikipedia's category of [hypothetical compounds](https://en.wikipedia.org/wiki/Category:Hypothetical_chemical_compounds).** It holds many that have been made, such as gold(III) sulfide.
- **The blind tests of [crystal structure prediction](https://doi.org/10.1107/S2052520624008679).** CC BY, and about 20 crystals that computers did or did not predict. Which rank counts as a success would be our own judgment.

### Materials science, by branch

Checked 2026-12-25. Nearly every page on materials was about a predicted compound, and metals, ceramics, composites and biomaterials had none. About 10,600 articles under CC BY were found through Europe PMC, and 2,700 of their sentences call something open. The questions were picked by reading them, by the rules of the section above.

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| 114 papers, most of them reviews | `chemistry-questions` | CC BY 2.0 to 4.0, named in each file | 137 questions: 34 on metals and alloys, 25 on electronic, optical and magnetic materials, 20 on ceramics, glass, cement and composites, 18 on surfaces and friction, 12 each on polymers and on materials chemistry, 8 on batteries, 7 on biomaterials and 1 on catalysis |

Superconductors, magnetism and semiconductor physics are with the questions of physics.

Not used: the [Grand Challenge articles](https://www.frontiersin.org/journals/materials) of Frontiers in Materials. They name goals, such as better glass or safer reactors, and ask almost nothing that could be settled.

### Discovering materials

Checked 2026-12-25. No long list of open questions about finding new materials was found, so these are short. All are quoted, and copied once.

| List | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| [Data and benchmarks for AI-driven materials discovery](https://arxiv.org/abs/2612.27911), 2026 | `priority-lists` | CC BY 4.0 | 4 questions, such as why materials that AI recommends are hard to reproduce |
| [Making materials with AI](https://arxiv.org/abs/2605.00313), 2026 | `priority-lists` | CC BY 4.0 | 3 questions |
| [Growing crystals from a melt](https://doi.org/10.1038/s42004-021-00571-6), 2021 | `priority-lists` | CC BY 4.0 | 3 questions |
| [Defects in atom-thin materials](https://doi.org/10.3762/bjnano.17.31), 2026 | `priority-lists` | CC BY 4.0 | 1 question |
| Two more [workshops](https://science.osti.gov/bes/Community-Resources/Reports) of the US Department of Energy, on experimental tools and on AI at its laboratories | `doe-key-questions` | Public domain | 6 key questions |

Not used: the [workshop report on autonomous materials laboratories](https://www.mgi.gov/sites/mgi/files/MGI_Autonomous_Materials_Innovation_Infrastructure_Workshop_Report.pdf) of the US Materials Genome Initiative, which lists needs such as reference data and asks few questions that could be settled.

### Fusion and climate models

Checked 2026-12-25. Everything was copied once, so nothing needs upkeep. The questions follow the rules of the section above: the words of the source, with our subject before a colon and square brackets in place of an abbreviation.

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| Five reports of the US Department of Energy on fusion: [magnetic fusion](https://science.osti.gov/-/media/fes/pdf/workshop-reports/Res_needs_mag_fusion_report_june_2009.pdf) (2009), [walls](https://science.osti.gov/-/media/fes/pdf/workshop-reports/2016/PMI_fullreport_21Aug2015.pdf) and [sudden losses of plasma](https://science.osti.gov/-/media/fes/pdf/program-news/Transients_Report.pdf) (2015), [machine learning](https://science.osti.gov/-/media/fes/pdf/workshop-reports/FES_ASCR_Machine_Learning_Report.pdf) (2019), and [laser fusion](https://science.osti.gov/-/media/fes/pdf/workshop-reports/FES_Grand_Challenges_Report_final.pdf) (2009) | `doe-key-questions` | [Government information on its sites is in the public domain](https://www.energy.gov/web-policies) | 75 questions, among them how to predict, avoid and control disruptions |
| Six reports of the same department on clouds, rain and climate models: [ice in clouds](https://science.osti.gov/-/media/ber/pdf/workshop-reports/2026/ASR-IceProcesses-Workshop-Report-SC-2023_Digital.pdf) (2026), [clouds at sea](https://science.osti.gov/-/media/ber/pdf/workshop-reports/2024/BER-ShipObservationsReport_final.pdf) (2024), [AI for the Earth system](https://ess.science.energy.gov/wp-content/uploads/2023/05/AI4ESP-Workshop-Report.pdf) and [brighter clouds](https://science.osti.gov/-/media/ber/pdf/community-resources/2022/WorkshopReport_20221109_FINAL.pdf) (2022), [rain](https://science.osti.gov/-/media/ber/pdf/workshop-reports/2021/EESM_0073_REPORT_NOAA-DOEworkshop-210720.pdf) (2021), and [testbeds](https://science.osti.gov/-/media/ber/pdf/Brochures/CESD_Atmospheric_Testbed_Workshop_V9_LOW.pdf) (2013) | `doe-key-questions` | As above | 43 questions |
| The plans of six comparisons of climate models: [CMIP6](https://doi.org/10.5194/gmd-9-1937-2016), [CMIP7](https://doi.org/10.5194/gmd-18-6671-2025), [clouds](https://doi.org/10.5194/gmd-10-359-2017), [polar warming](https://doi.org/10.5194/gmd-12-1139-2019), [aerosols and chemistry](https://doi.org/10.5194/gmd-10-585-2017) and [land use](https://doi.org/10.5194/gmd-9-2973-2016) | `priority-lists` | CC BY 3.0 or 4.0 | 27 questions |
| [A paper in Earth System Dynamics](https://doi.org/10.5194/esd-15-1319-2024) (2024) and [one on emulating climate models](https://arxiv.org/abs/2605.22248) (2026) | `priority-lists` | CC BY 4.0 | 7 questions, one of them about fast emulation |
| [Wurzel and Hsu's record of fusion results](https://doi.org/10.1063/5.0297357), 2025 | `fusion-gain` | CC BY 4.0 | Whether each of three ways to fuse atoms gave more energy than it took in. One did, in December 2022. The other two are listed as open, with the best result so far |
| [WeatherBench](https://sites.research.google/gr/weatherbench/), scores for 2022 | `weatherbench` | No license is stated for the scores, so only the numbers are kept | Eight pages: whether AI forecasts a quantity better than the leading physics-based model |

**Traps:**

- **Energy in is not power from the wall.** The gain in `fusion-gain` compares the fusion energy with the energy that the laser delivered, or with the heat sent into the plasma. That is far less than the machine draws from the grid, and the pages say what is compared.
- **Google runs WeatherBench and made the AI model that leads it.** Each page says so.
- **WeatherBench measures weather, up to 14 days ahead.** It says nothing about climate. No source was found that says which questions on emulating a climate are settled.
- **Rain is checked against ERA5 only**, which is itself partly the output of a model.
- **The reports are up to 17 years old and do not say what was settled since.** Questions that later work seems to have answered were left out, such as whether AI can learn to control a tokamak.

**Looked at and not used:**

- **"Rewiring climate modeling"**, an article on machine learning emulators. nature.com refuses automated readers.
- **Zenodo's search.** Its robots.txt closes the API. The workshop reports of Blue-Action found there have questions for discussion, too vague to settle.
- **The plans of other comparisons in CMIP6**, for oceans, ice sheets, monsoons, past climates and causes of change. They state aims and ask no question that stands on its own.
- **EUROfusion's reports on stellarators.** No license was found.
- **[A review of emulators](https://arxiv.org/abs/2603.22320)** (CC BY). It asks no list of questions.
- **Other reports of the Department of Energy**, on measuring rain in models, mountains, plants and the southeast coast. Their questions need the text around them.
- **The department's report on laser fusion as a power source (2022).** Its questions are about planning. The one on the frontiers of plasma science was read later, see "Physics" below.

### Physics

Checked 2026-12-25. The aim was every branch of physics that had few or no open questions here. Everything was copied once, so nothing needs upkeep. The questions follow the rules of the sections above: the words of the source, with our subject before a colon and square brackets in place of an abbreviation.

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| Nine reports of the US Department of Energy: [plasma science](https://science.osti.gov/-/media/fes/pdf/program-news/Frontiers_of_Plasma_Science_Final_Report.pdf) (2016), [matter at extreme pressure](https://science.osti.gov/-/media/fes/pdf/workshop-reports/Hedlp_brn_workshop_report_oct_2010.pdf) (2010), [low-temperature plasma](https://science.osti.gov/-/media/fes/pdf/workshop-reports/Low_temp_plasma_workshop_report_sept_08.pdf) (2008), nuclear physics in [2015](https://science.osti.gov/-/media/np/nsac/pdf/2015LRP/2015_LRPNS_091815.pdf) and [2023](https://science.osti.gov/-/media/np/pdf/Reports/2024/2024-NSAC-LRP-Report_Final.pdf), [quantum materials](https://science.osti.gov/-/media/bes/pdf/reports/2016/BRN_Quantum_Materials_for-Energy_Relevant_Technology.pdf) (2016), [ultrafast X-rays](https://science.osti.gov/-/media/bes/pdf/reports/2018/Ultrafast_x-ray_science_rpt.pdf) (2017), [quantum systems](https://science.osti.gov/-/media/bes/pdf/reports/2018/Quantum_systems.pdf) (2018) and [matter and energy](https://science.osti.gov/-/media/bes/besac/pdf/Reports/Challenges_at_the_Frontiers_of_Matter_and_Energy_rpt.pdf) (2015) | `doe-key-questions` | Work of the US government | 169 questions |
| 42 papers, most of them reviews, on superconductors, magnets, glass, active matter, fluids, optics, atoms in strong light, the foundations of quantum physics, statistical physics, biophysics, nuclear and particle physics, accelerators and structured sound. Each file in `papers/` names its paper | `priority-lists` | CC BY 3.0 or 4.0, checked for each paper at DataCite, Crossref or the journal | 218 questions |

**Traps:**

- **A review often answers its own question.** Many ask one only to introduce a section. Those were left out, such as whether shear alone can jam a pile of grains.
- **arXiv shows its own default license for most papers,** and it does not allow quoting whole lists. Only papers under CC BY were read, so well-known reviews are missing.
- **The oldest report is from 2008.** None of them says what was settled since.

**Looked at and not used:**

- **Acoustics has no usable list.** [Unsolved problems in acoustics](https://physicstoday.aip.org/features/unsolved-problems-in-acoustics) in Physics Today is under copyright, and roadmaps on sound in materials name goals and ask no questions. The subject has only a few questions from a roadmap on structured waves.
- **[Eight mathematical questions on fluids and structures](https://doi.org/10.4171/RLM/870).** It needs a subscription.
- **Older reports of the Department of Energy on superconductivity, magnets and light.** Their links return a web page in place of the report.
- **Radiation physics.** Nothing beyond the doses used in medicine, which this site does not ask about.
- **[Big Mysteries Survey](https://arxiv.org/abs/2605.11058)** (CC BY). It asks physicists what they believe, and each mystery in it has a page.

### Biology

Checked 2026-12-25. Searches of [Europe PMC](https://europepmc.org) for reviews with a list of open questions gave about 30,000 papers under CC BY. Their texts came from the [open bucket](https://registry.opendata.aws/ncbi-pmc/) of PubMed Central, and Claude read the lists and chose. Everything but Re:wild was copied once, so nothing needs upkeep.

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| 299 papers, most of them reviews with a box of outstanding questions | `biology-questions` | CC BY 2.0, 3.0 or 4.0, named in each file | 1,019 questions in the words of the papers: plants, microbes, water life, animals, evolution, the brain, cells, parasites, development, immunity, aging, ecosystems, fossils, viruses, hormones and more |
| [The World's Rediscovered Species](https://doi.org/10.1371/journal.pone.0022531), 2011, Table S1 | `rediscovered-species` | CC BY 4.0 | 350 amphibians, birds and mammals that were lost and found again |
| [Re:wild's most wanted lost species](https://www.rewild.org/lost-species), and those [found](https://www.rewild.org/lost-species/found) | `rewild-lost-species` | All rights reserved, so facts only: names, when each was last seen and how long it was lost. `robots.txt` allows both pages | 40 species, among them fish, insects, reptiles, plants, a coral and a fungus. 19 are still lost |

**Which questions were left out:** those that a stranger could not follow, those about methods or careers, those whose answer the paper gives itself, and most that name single genes. A question that needs its subject has it in front, before a colon.

**Traps:**

- **The key of a page holds the place of the question in its paper.** Never renumber them.
- **The table of rediscovered animals is from 2011.** Some may be lost again, or extinct, so the page says that an animal was found and not that it still lives. The ivory-billed woodpecker is left out, because the paper itself says that its rediscovery is unconfirmed.
- **Re:wild's pages have slips**, such as a year in the future and one set of facts on two birds. The year of the find is not read, and facts that stand on two species are dropped.

**Looked at and not used:**

- **Lists of 50 or 100 questions** on [palaeoecology](https://doi.org/10.1111/1365-2745.12195) and [microbial ecology](https://doi.org/10.1093/femsec/fix044) (CC BY-NC and CC BY-NC-ND), and on [plant science](https://doi.org/10.1111/nph.18771), whose record names no open license.
- **A second opinion on which birds, fish, reptiles or plants are species.** A page needs two lists that can disagree, as mammals have. ITIS covers the others too, but every second list that was found turns readers away.

### Earth science, farming and the environment

Checked 2026-12-25.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| 76 papers that list open questions | `earth-questions` | CC BY 2.0, 3.0 or 4.0, named in each file | 474 questions in the words of the papers: soil, oceans, crops, weather, livestock, water, animal health, coasts, earthquakes, forests, food and more | Copied once. Page keys use the place in the list, so never renumber |
| 51 reviews that pool the studies of others | `environment-reviews` | CC BY 3.0 or 4.0 | 66 findings, most of them settled, on farming, soil, forests, rivers, seas and wildlife | The sentence shown is the review's own, and square brackets replace its abbreviations |
| [Quaternary fault and fold database](https://doi.org/10.5066/F7S75FJM) of the US Geological Survey, 2020 | `us-faults` | Work of the US government | 1,700 named faults: 1,593 with good evidence that they moved in the past 1.6 million years (class A), 107 without (class B) | Faults called "unnamed" are left out. A fault has several sections, and the best class counts |
| [Global Historical Tsunami Database](https://doi.org/10.7289/V5PN93H7) of NOAA | `tsunamis` | Work of the US government | 3,146 events since 2000 BC, each rated from "definite tsunami" to "erroneous entry" | The site asks robots to wait a minute between pages, so the list was copied once. Its places are in capitals and shortened, and were spelled out by a script |
| Wikipedia's lists of [confirmed](https://en.wikipedia.org/wiki/List_of_impact_structures_on_Earth) and [possible](https://en.wikipedia.org/wiki/List_of_possible_impact_structures_on_Earth) impact structures | `impact-craters` | CC BY-SA 4.0, names and facts only | 324 structures, 203 of them confirmed | One that moves from the second list to the first is settled by that |

**Looked at and not used:**

- **[Conservation Evidence](https://www.conservationevidence.com).** Non-commercial license, and it turns AI readers away.
- **[23 unsolved problems in hydrology](https://doi.org/10.1080/02626667.2019.1620507)** and Carbon Brief's questions: CC BY-NC-ND. The 50 priority questions of palaeoecology: CC BY-NC.
- **NASA's CORE report of 2016 on the solid Earth, and lists on life underground and on seabirds.** Their licenses are not clear.
- **The minerals of the International Mineralogical Association.** No terms that allow reuse. Wikipedia's list of them is used, see [below](#water-weather-minerals-roads-forensics-and-measurement).
- **The European farming practices library.** Closed until 3 January 2027, see [above](#farming-practices-waiting).

### Water, weather, minerals, roads, forensics and measurement

Checked 2026-12-26, after an outside review of the site asked for these subjects. All sources but `minerals` were copied once.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [World Weather Attribution](https://www.worldweatherattribution.org) | `weather-attribution` | None stated. Our question, a few words of the study and a link | 128 studies: 91 found that climate change made the event worse or more likely, 17 that it did not, 7 found it in part, 13 could not tell | Each verdict was read from the summary of the study, by Claude |
| [Countermeasures That Work](https://rosap.ntl.bts.gov/view/dot/72947), 11th edition, US National Highway Traffic Safety Administration, 2023 | `road-safety` | Work of the US government | 122 laws and programs | Five or four stars are found, three are a candidate, two or one are open. Where the report gives no stars, its text decides: 18 were tested and do not work, and 17 are open |
| [Crash Modification Factors Clearinghouse](https://cmfclearinghouse.fhwa.dot.gov), US Federal Highway Administration | `road-safety` | Work of the US government | 104 changes to roads | Our own count, of the estimates for all kinds of crashes with four or five stars. Found: two studies or more, and nearly all clear estimates on one side. One study makes a candidate. Where none is clear, or the middle one points the other way, it is open |
| [Forensic Science in Criminal Courts](https://obamawhitehouse.archives.gov/sites/default/files/microsites/ostp/PCAST/pcast_forensic_science_report_final.pdf), 2016, and reviews by NIST of [bite marks](https://doi.org/10.6028/NIST.IR.8352), [mixed DNA](https://doi.org/10.6028/NIST.IR.8351) and [digital evidence](https://doi.org/10.6028/NIST.IR.8354) | `forensic-methods` | Works of the US government | 21 findings | The verdict is in the sentence that the page shows |
| Solar cell efficiency tables, [version 66](https://doi.org/10.1002/pip.3919), and those for [new inorganic materials](https://doi.org/10.1088/2515-7655/ae862a), version 3 | `solar-cells` | CC BY 4.0 | 85 records | What a test center measured is confirmed. What only its makers measured is a candidate |
| [Precursor Genome](https://doi.org/10.5281/zenodo.21285545), Lawrence Berkeley National Laboratory, 2026 | `solid-reactions` | CC BY 4.0 | 929 pairs of 46 solids, heated together by a robot: 227 reacted, 702 did not | Its four words decide. "Completely" and "partially reacted" are found, and a candidate where the new compound is under 5% of the sample. "Unreacted" is not found. So is "transformed", where one side changed without the other. Left out: 26 without a result, 13 whose X-rays were not accepted, 52 without a temperature, 12 pairs of one metal, 3 without a list of what was found |
| 62 papers: reviews, and tests in which many laboratories measured the same thing | `physical-reviews` | CC BY, checked in OpenAlex | 73 findings on water, carbon removal, concrete, wind and biogas, forensic science, and measurement | Each finding is a sentence of the abstract |
| Wikipedia's [list of recognized minerals](https://en.wikipedia.org/wiki/List_of_minerals_recognized_by_the_International_Mineralogical_Association) | `minerals` | CC BY-SA 4.0, names and facts only | About 5,800 minerals: 5,700 recognized, 101 doubtful, 18 never approved, 2 struck out | Lags the official list of 6,226. Steps between two minerals and hypothetical ones are left out. Wikipedia refuses fast readers, so the 22 pages are read 30 seconds apart |

**Looked at and not used:**

- **[Key comparisons](https://www.bipm.org/kcdb/) of the International Bureau of Weights and Measures.** Its terms ask users to indemnify it, and its interface does not give the results. Published tests among laboratories take its place.
- **[NIST's adsorption database](https://adsorption.nist.gov).** Its robots.txt closes the lists. Three published tests among laboratories cover the same question.
- **[Meteoritical Bulletin](https://www.lpi.usra.edu/meteor/).** Its robots.txt closes the search. NASA's copy is from 2013 and does not say which meteorites are doubtful.
- **RRUFF and Mindat**, the databases of minerals. They turn automated readers away.
- **Carbon Brief's map of attribution studies.** Non-commercial license.
- **iRAP's toolkit of road safety.** Its terms forbid reuse.
- **NIST's review of firearm examination.** Not yet published.
- **Solar cell efficiency tables, version 68.** CC BY-NC. Version 69 is CC BY and can replace 66 once its text is in an open archive.

### Water, oceans, weather, natural hazards, maps and fossils

Checked 2026-12-26, after a fourth outside review found these subjects thin. Fossils had 42 open questions and no answers. All sources were copied once.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [US Geological Survey FAQs](https://www.usgs.gov/faqs) | `earth-answers` | Work of the US government | 41 questions on earthquakes, volcanoes, landslides, floods and the magnetic field | The words that decide each one are on the page. "Sometimes" is a candidate, "geophysicists differ" and "no one knows" are open |
| [Ocean Facts](https://oceanservice.noaa.gov/facts/), National Ocean Service | `earth-answers` | Work of the US government | 29 questions on the ocean and the shape of the Earth | The same |
| [Severe Weather 101](https://www.nssl.noaa.gov/education/svrwx101/), National Severe Storms Laboratory | `earth-answers` | Work of the US government | 22 questions on tornadoes, lightning, hail and snow | The same |
| [Weather and climate extremes](https://wmo.int/), World Meteorological Organization | `earth-answers` | Text may be reproduced with an acknowledgement | 9 weather records that its experts checked | A record that the experts accepted is settled. One that they rejected is not found |
| 129 papers | `earth-reviews` | CC BY, checked in OpenAlex and, where it says so, in Crossref | 141 findings on water, oceans, weather, hazards, maps, measurement and fossils | Each finding is a sentence of the abstract. A review or a long record can support or reject a claim. A single study that supports one side of a debate is mostly a candidate |
| Climate Science Special Report, 2017, eight chapters on [NASA's report server](https://ntrs.nasa.gov/citations/20180001310) | `climate-science-report` | Work of the US government | 28 findings with a rating | High and very high confidence are high. "Medium to high" is medium. Findings that `nca5` has are left out |

**Looked at and not used:**

- **The rest of the US Geological Survey's FAQs.** The site stopped answering after about 55 pages, so only those are used.
- **Storm Prediction Center.** Its robots.txt closes the site.
- **Hurricane questions of NOAA's Atlantic laboratory.** It refuses automated readers.
- **The table of weather extremes of the World Meteorological Organization.** It loads by script. Its press releases say what the experts decided.
- **Lists of dinosaurs and of state weather records.** Large sets of near-identical entries, which would hide the other subjects.

### Settled questions for fields that had almost none

Checked 2026-12-26. Materials, chemical engineering, the environment, climate and farming showed 0 to 7% settled, because their sources were lists of open questions. These sources record answers. All were copied once, so nothing needs upkeep.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [US Chemical Safety Board](https://www.csb.gov/investigations/completed-investigations/) | `chemical-accidents` | Work of the US government | The causes of 58 fires, explosions and toxic leaks | One page for each closed investigation that states a cause. A probable or likely cause is a candidate |
| [Green Chemistry Challenge](https://www.epa.gov/greenchemistry/green-chemistry-challenge-winners), US Environmental Protection Agency | `engineering-answers` | Work of the US government | 84 cleaner ways to make or do something that work | The agency describes each winner. Medicines and winners described only in the words of marketing are left out |
| [Skeptical Science](https://skepticalscience.com/argument.php) | `climate-answers` | None stated. Our question, a few of its words and a link | 58 claims about the climate that measurements answered | Claims about policy, people or money are left out, and so are answers that it hedges |
| 56 papers | `settled-debates` | CC BY | Debates in chemistry, materials, biology, planets and climate that a later paper calls settled | The page shows the sentence. A paper that says it has settled the question itself is left out |
| 36 more reviews of materials, chemical engineering and energy, and 53 of soil, farming, ecosystems and climate | `physical-reviews`, `environment-reviews` | CC BY | 89 findings | Each finding is a sentence of the abstract |

**Predicted materials count in smaller groups.** Each group was a whole source, so one open entry hid every answer. They are now sorted by chemistry and by the score that a computer gave them before anyone tried them, never by the result. The rule stays: a group is settled when all its entries are.

**Looked at and not used:**

- **Causes of accidents that the Chemical Safety Board does not state plainly**, such as Delaware City in 2005.
- **Lists of tested superconductors** by Hosono and others. The tables are pictures.
- **The JRC library of farming studies.** Closed until January 2027.
- **[Conservation Evidence](https://www.conservationevidence.com).** Non-commercial license.
- **Data sets of quasicrystals and high-entropy alloys.** They list what was made, without a question that was open before.

### Overturned medical practices and measurements that do not agree

Checked 2026-12-26, for the page [Evidence](SPEC.md#65-pages). Both were copied once, so nothing needs upkeep.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [Herrera-Perez et al. (2019)](https://doi.org/10.7554/eLife.45183), a review of the trials in three medical journals | `medical-reversals` | CC BY 4.0 | 300 of its 396 medical practices that a trial overturned | The question is ours, and the page shows a sentence of the review and names the trial. Left out: practices that later trials support again, such as closing a hole in the heart after a stroke, trials that ask the same as another, and what is too unclear for a question |
| [Review of Particle Physics](https://pdg.lbl.gov/2026/api/index.html), database of the 2026 edition | `particle-measurements` | CC BY 4.0, stated in the file | 54 masses, widths and other properties | Those in its summary tables where the authors made the error of the average 1.95 times as large or more, because the measurements lie too far apart. The lowest and highest results are those in the average |

**Looked for and not found:** a list that we may read of rival explanations for the same finding. That idea has no group. Forecasts have the public bets of Long Bets.

### Engineering, by branch

Checked 2026-12-26. Electrical, mechanical, biomedical and control engineering had 5 to 30 problems each, nearly all open, and transport had few settled ones. These sources record answers. All were copied once, so nothing needs upkeep.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [Investigation reports](https://www.ntsb.gov/investigations/AccidentReports/Pages/Reports.aspx), US National Transportation Safety Board | `accident-investigations` | Work of the US government | The causes of 131 crashes, fires, collapses and leaks since 1991 | One page for each accident. Mostly those where a machine, a structure or a design failed |
| [Wikipedia](https://en.wikipedia.org/wiki/List_of_major_power_outages) | `power-failures` | CC BY-SA. Our question, a few of its words and a link | The causes of 35 large blackouts | A cause that the article only believes or attributes to a minister is a candidate. Articles that give no cause are left out |
| 99 papers: reviews, and tests in which many laboratories measured the same thing | `engineering-reviews` | CC BY, checked in OpenAlex | 119 findings on the power grid, factories, machines, vehicles, buildings, offices, transport, road safety, devices for the body, and waste | Each finding is a sentence of the abstract |

**"Probable cause" is no sign of doubt in these reports.** It is what the law calls every finding of the board. Where the board itself says "likely", the cause is a candidate, and where it says "undetermined", the question is open.

**Traps:**

- **A report quotes the causes of other accidents too.** Each quote was checked against the accident that the report is about.
- **Many reviews of AI and "Industry 4.0" only repeat what their papers promise.** Findings such as "can significantly improve" were left out, and so were gains of "up to" some percent.

**Looked at and not used:**

- **[PGLib-OPF](https://github.com/power-grid-lib/pglib-opf), 66 test cases of the cheapest way to run a power grid.** CC BY. Its table shows how far one method is from a proof, and other papers have closed that gap for many cases, so "open" would often be wrong.
- **[ITS knowledge site](https://www.itskrs.its.dot.gov) of the US Department of Transportation, and the reports of the US pipeline and energy regulators.** They turn robots away.
- **The search service behind the reports of the safety board.** Only the public report files were read.

**Open questions for the thin branches.** On 2026-12-26, 78 questions from 78 more papers went into `engineering-questions`, which now holds 284: robots and control 17, machines and metals 15, electronics, networks and power 15, batteries and heat storage 8, signals 6, wave power, wrecks and tidal lagoons 4, architecture 4, and a few on vehicles, travel, solar cells, chips and devices for the body. The sentences come from the abstracts of 5,522 papers that OpenAlex marks CC BY. Each license was then checked at Crossref or at the copy that carries it. Left out: papers that only say they discuss open problems, papers that go on to answer the question, and four whose license was in doubt. Architecture stays thin, because its papers rarely call anything open.

### Physical and engineering subjects that fell just short

Checked 2026-12-26. A subject counts as well covered with five open problems, five settled ones and two independent sources (SPEC 6.5). Forty subjects in the physical world and in engineering fell short, most by one of the three. Papers were searched one subject at a time in OpenAlex, and each license was checked in Crossref.

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| Papers, mostly reviews and tests by many laboratories | `physical-reviews`, `earth-reviews`, `engineering-reviews`, `environment-reviews` | CC BY | About a hundred findings on waves, fluids, plasma, measurement, sound, vacuum, landslides, floods, buildings, fuels and more |
| [Tsunami questions](https://www.tsunami.gov/?page=tsunamiFAQ), US Tsunami Warning Centers | `earth-answers` | Work of the US government | 8 answers |
| 5 papers that name a gap in knowledge | `engineering-questions`, `chemistry-questions` | CC BY | Open questions on algal fuel, wood and heat in buildings, and chemical analysis |

**Problems we already had were filed too narrowly.** Twelve rules in `parts-by-title.ts` add a second subject by the words of a title, such as tsunamis for a problem that sat only under oceanography.

**Subjects without a good open source:** chemical health and safety, filtration, process chemistry, bioengineering, computational mechanics, radiation, media technology and general energy. Their papers either promise results or repeat advice, and few say that a question is open. A search of the full text of open reviews filled most of these the next day, as the section after the next one tells.

### Nine physical and engineering sources from an outside list

Checked 2026-12-26. An outside reviewer sent 23 sources, matched to subjects without checking the records. Nine were for the physical world and engineering. Four were added, all copied once. Each has thousands of small entries or close to it, so a page is about a topic and lists its entries.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [Physlib](https://github.com/leanprover-community/physlib) | `physlib-topics` | Apache 2.0 | The files on ten parts of physics with at least five results | As Mathlib. A file that says "sorry", "admit" or "axiom" outside its comments is left out. The results follow from definitions, so they are mathematical physics and no test of nature |
| [Defect investigations](https://www.nhtsa.gov/nhtsa-datasets-and-apis), US National Highway Traffic Safety Administration | `recall-investigations` | Work of the US government | 1,416 closed investigations with a recall, on 20 pages by the part that failed | A decision of an office, and not a proven cause. Only the public fields are used, without the summaries, which quote manufacturers |
| [Catchment Data Explorer](https://environment.data.gov.uk/catchment-planning/), Environment Agency | `england-waters` | Open Government Licence 3.0 | The 2025 grade of 4,919 rivers, lakes, coasts and bodies of groundwater, on 117 pages by catchment | The overall grade. All surface waters fail the test for chemicals, so none is good overall. Those with good ecology have a list of their own |
| [XBandgap](https://zenodo.org/records/20777921) | `band-gaps` | CC BY 4.0 | The measured band gaps of 1,467 compounds, on 14 pages by chemistry | 359 were measured more than once and show the average. The rest wait for a second measurement, so each page is settled in part. A gap of zero can mean missing data and is left out |

**Not used:**

- **[Battery Failure Databank](https://www.nlr.gov/transportation/battery-failure).** Its own terms ask every user to carry a long notice and to pay for claims against the laboratory. That does not fit downloads under CC BY.
- **[echemdb](https://zenodo.org/records/21412548), 358 electrochemical curves.** CC BY. Each is one recording of one experiment, copied from a figure. None asks or answers a question.
- **[Extremely variable quasars](https://zenodo.org/records/10421060), 14,012.** CC BY. The paper picked them by a limit that it set itself, so a page could only say that a quasar is in the paper.
- **[Beyond GWTC-3](https://zenodo.org/records/14537407), 57 files on gravitational waves.** It works out the masses again for events that `gwosc` lists or that other groups claim. It does not say which are real.
- **[Quarry blasts](https://earthquake.usgs.gov/earthquakes/search/) of the US Geological Survey, about 134.** Public domain. Nine in ten are at one place in Utah, and the list does not say that the origin of any was ever in question.

### Physical and engineering gaps from an outside list of papers

Checked 2026-12-27. An outside reviewer sent 88 papers and one table for 24 subjects in the physical world and engineering. The reviewer had checked the license of each paper and not what it settles. All 88 are CC BY and none is retracted, by Europe PMC.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [Safer Chemical Ingredients List](https://www.epa.gov/saferchoice/safer-ingredients), US Environmental Protection Agency | `safer-chemicals` | Work of the US government | 984 ingredients of cleaning products, on 15 pages by use | A decision of an office about one use. Each page keeps the agency's three grades apart and says that low concern does not mean safe in every amount or for every use |
| 9 of the 88 papers | `physical-reviews`, `earth-reviews`, `engineering-reviews` | CC BY | A crystal structure, a proof that confirms an old theory of buckling, control of a fusion plasma, and six claims from one study each | The six stand as claims that wait for a check, and not as settled |
| 20 other papers, found in OpenAlex | The same three | CC BY | Trials, reviews and tests by many laboratories or teams on filters, computer models, materials, heat, drag and landslides | As the other findings in these sources |
| 54 open reviews, searched in full text at Europe PMC | `engineering-questions`, `chemistry-questions`, `earth-questions` | CC BY | 56 open questions, each with the sentence that calls it open | As the other questions in these sources |

Three rules in `parts-by-title.ts` add radiation, fluid flow and computational mechanics to problems that name them in their title.

**Not used, 79 of the 88 papers.** Each reports one experiment, one computer model or one method from a single group, such as the strength of one new composite or how well one plant cleaned its water. No other group has checked them, and none asks a question that others share. They are listed here by their number in PubMed Central, so that nobody reads them again.

| Subject | Papers |
| --- | --- |
| Bioengineering | PMC13512510, PMC11819881, PMC11722070, PMC11354056, PMC11121971 |
| Filtration | PMC13805480, PMC13805283, PMC13805265, PMC13609314, PMC13414083 |
| Fluid flow | PMC13208439, PMC13139520, PMC13028134, PMC12899416, PMC12678795, PMC12298057, PMC12214782, PMC11990277, PMC11254937, PMC11039767 |
| Process chemistry | PMC12575668, PMC11344822, PMC11246507, PMC11015025, PMC9879947 |
| Computational mechanics | PMC13706294, PMC13558554, PMC12394653, PMC11820550, PMC10603053, PMC9228970, PMC9229667, PMC9085891, PMC7725813, PMC6263644 |
| Environmental engineering | PMC13392420, PMC13529713, PMC13190684, PMC13365516, PMC13087116 |
| General materials | PMC13860434, PMC13861179, PMC13860205, PMC13363433, PMC13049075, PMC12897950, PMC12820062, PMC12891499, PMC12569191, PMC12540795 |
| Disaster prevention | PMC13161302, PMC9209464, PMC6553725, PMC6013199 |
| Landslides | PMC13843901, PMC13750616, PMC13381970, PMC13342258, PMC13132196, PMC13123955, PMC12885304, PMC11772778, PMC10796747 |
| Radiation | PMC13609726, PMC13566933, PMC13499806, PMC13516572, PMC13414378, PMC13645620, PMC13287789, PMC13303724, PMC12630641, PMC12508465 |
| Six other subjects (signals, fuels, alloys, soft matter, strength of materials, soils) | PMC13885496, PMC13865540, PMC13860444, PMC13742911, PMC13630788, PMC12764991 |

### Computing, AI, robotics and applied mathematics

Checked 2026-12-25. Three open collections were searched by script, and Claude read what they gave and chose. Everything was copied once into `computing-papers`, so nothing needs upkeep.

| Where the papers came from | Terms | What it gives |
| --- | --- | --- |
| [Reports of the Dagstuhl workshops](https://drops.dagstuhl.de), about 1,040 read | CC BY 3.0 or 4.0, named in each report. The oldest manifestos are CC BY-NC-ND and were left out | Databases, software engineering, privacy, charts, robots, networks and theory, as groups of researchers wrote them down |
| Papers on arXiv under CC BY 4.0, found through [DataCite](https://api.datacite.org), about 200 read | CC BY 4.0 | AI, how models work inside, robotics, control, statistics and software |
| Journal papers in the [open bucket](https://registry.opendata.aws/ncbi-pmc/) of PubMed Central, about 34,000 searched | CC BY 2.5 or 4.0 | Robots and people, statistical methods, fluids, codes and signals |

Together 252 papers give 653 questions.

**New parts:** "Robotics", "Databases and search" and "Software engineering" under computer science, and "Machine learning", "Language and speech" and "Computer vision" under artificial intelligence. Questions for proof are filed by class of the Mathematics Subject Classification, such as 76 for fluids and 93 for control.

**Which questions were left out:** those that a stranger could not follow, those that the paper answers itself, matters of organizing a field, and most theory questions from before 2017, because many are solved by now.

**Traps:**

- **"It remains unclear" is mostly the reason for the study that says it.** Such a sentence counts only where the paper does not go on to answer it.
- **arXiv shows its own default license for most papers,** so well-known lists in machine learning are missing. Only papers under CC BY were read.
- **The key of a page holds the place of the question in its file.** Never renumber them.

**Looked at and not used:**

- **Journals of MDPI and Springer** refuse automated reading. Their papers were read only where PubMed Central has them.

### Medicine, by specialty

Checked 2026-12-25. Several specialties had fewer than ten questions, and urology had none. Searches of [Europe PMC](https://europepmc.org) for reviews and for lists of research priorities gave about 21,600 papers under CC BY. Their texts came from the [open bucket](https://registry.opendata.aws/ncbi-pmc/) of PubMed Central, and Claude read the lists and chose. They were copied once, so nothing needs upkeep.

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| 209 papers: reviews with a list of open questions, and priorities that patients, carers and doctors agreed on | `medicine-questions` | CC BY 2.0, 3.0 or 4.0, named in each file | 515 questions in the words of the papers: kidneys, blood, liver, transplants, reproductive medicine, skin, the bladder and prostate, teeth and gums, ear, nose and throat, imaging, rehabilitation, pain, emergency care, old age, palliative care, surgery and more |

**Which questions were left out:** those about which drug or dose to take, those that a stranger could not follow, those about careers or the work of one hospital, and those whose answer the paper gives itself. Every question is quoted. Words in square brackets explain an abbreviation, and a subject before a colon is ours.

**Traps:**

- **The key of a page holds the place of the question in its paper.** Never renumber them.
- **The oldest paper is from 2010.** None of them says what was settled since.

**Looked at and not used:**

- **Medical microbiology, medical biochemistry and histology have no list of their own.** Their questions stand under infections, immunity and biochemistry.
- **Pathology and forensic medicine have few lists.** Most papers there ask questions only to introduce a section.
- **The website of the James Lind Alliance.** Its `robots.txt` turns readers away. Its lists are used where the group behind one published it under CC BY.

### Diseases and cures

On 2026-12-26 Dan asked for a page for each common disease and each rare genetic one, with the answers to the same few questions. All checked that day.

**Added:**

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [MedlinePlus](https://medlineplus.gov/healthtopics.html) health topics, with pages of the CDC and the National Institutes of Health (public domain) | `medlineplus` | 335 diseases: is the cause known, can it be prevented, treated and cured, and was it wiped out? Copied once, one quoted sentence for each answer | For 143 of them we found a treatment and no clear statement about a cure, and the page says so. The medical encyclopedia on the same site is under copyright. Its robots.txt closes `/xml/`, so the topics were read from their pages |
| [Orphadata](https://www.orphadata.com/) by Orphanet (CC BY 4.0) | `orphanet` | About 4,800 rare genetic diseases, with their genes, how common they are and when they begin. Those above are left out | Subtypes and groups are entries too. Only the kinds that Orphanet calls a disease get a page |
| [Mondo Disease Ontology](https://mondo.monarchinitiative.org/) (CC BY 4.0) | `orphanet` | The number that GenCC uses too, so that genes and diseases link to each other | It writes a few names of people without a capital |
| [openFDA](https://open.fda.gov/) labels (CC0) and the [European Medicines Agency](https://www.ema.europa.eu/en/medicines) (reuse with credit) | `orphanet` | Approved uses that name a rare disease: about 140 diseases have one | Of the FDA's medicines only those for rare diseases and the biologics of a few groups are read. A label also names diseases that the medicine is not for. openFDA stops answering when it is asked too fast |

**Not usable:** the NHS site closes its pages on conditions to programs. The National Institute of Neurological Disorders and Stroke and health.nih.gov turn programs away. The FDA's own list of orphan drugs asks for visits at night only, and openFDA has the same approvals. MedlinePlus Genetics seldom says whether a disease can be cured.

### Gene regulation and genome design

Checked 2026-12-25. Two sources are read every week. The others were copied once, so nothing needs upkeep. The quoted questions follow the rules of "Open questions outside mathematics".

| Source | Adapter | Terms | What it gives |
| --- | --- | --- | --- |
| [VISTA enhancers](https://enhancer.lbl.gov/vista/), from the [UCSC Genome Browser](https://api.genome.ucsc.edu/getData/track?genome=hg38&track=vistaEnhancersBb) | `vista-enhancers` | [UCSC](https://genome.ucsc.edu/license/) lets anyone use the data of the browser. Facts only | 3,989 stretches of DNA, each tested in mouse embryos: 2,143 switched a gene on and 1,846 did not |
| [Jolma et al.](https://doi.org/10.1038/s41586-026-10798-9), Nature 2026, Supplementary Table 14 | `gene-control-proteins` | CC BY 4.0 | 1,639 human proteins that may control genes. The DNA that each recognizes is known for 1,317, worked out from a relative for 104 and unknown for 135. The other 83 probably recognize none |
| [Breuer et al.](https://doi.org/10.7554/eLife.36842), eLife 2019, Supplementary file 3 | `minimal-cell` | CC BY 4.0 | 91 genes of unclear function in JCVI-syn3A, a cell with a genome made in the laboratory |
| [Overath et al.](https://doi.org/10.5281/zenodo.15722219), 2025 | `designed-binders` | CC BY 4.0 | 13 targets that a protein designed by computer has bound |
| [The Millennium Problems for Biology](https://millenniumproblems.bio/) | `biology-millennium` | All rights reserved, so only names and links are kept, and the questions are in our words | 11 of its 12 open challenges. The origin of life has a page already |
| 17 papers, most of them reviews with a box of open questions | `priority-lists` | CC BY 2.0 or 4.0 | 95 questions on gene regulation, CRISPR and synthetic cells |

**Traps:**

- **A negative VISTA test refutes nothing.** The DNA may work at another age or in another tissue, so it is "not found", and the page says why.
- **VISTA's own tables are closed to us.** They are on gitlab.com, whose robots.txt closes `/raw` and `/api`, and have no license. Its 2025 paper is CC BY-NC.
- **The letters in `gene-control-proteins` are our summary of the measured motifs.** A letter is given where it has more than half of the weight and twice that of the next one. N stands for the rest.
- **Most genes of the minimal cell with a named function were named by likeness to a known gene.** That is not settled, so they get no page.
- **The binder table seems to hold only a share of the designs that failed.** The pages count the designs that worked and give no rate. Left out: the contest entries for EGFR, which may start from a known antibody, and two targets named only by a code.
- **The minimal cell paper is from 2019.** It does not say which of its genes were explained since.

**Looked at and not used:**

- **ENCODE.** Its robots.txt closes the search, and its lists of candidate switches come from signals, not from a test of each.
- **[Human Transcription Factors](https://humantfs.ccbr.utoronto.ca/)**, 2018. The 2026 census replaces it.
- **Proteinbase** of Adaptyv, results of protein design contests. It states no terms.
- **"Building a synthetic cell together"** (CC BY-NC-ND) and **a list on synthetic biology from 2011** (CC BY-NC).
- **"Enhancers: five essential questions", "Emerging questions in transcriptional regulation" and "The past, present and future of de novo protein design".** None has an open license.
- **"Ten future challenges for synthetic biology".** It describes areas and asks no questions.
- **The Synthetic Yeast Genome Project.** Papers say that all 16 chromosomes have been made, and that putting them in one cell has not been done. No list of their state can be read by a program, so there is no page.
- **Designing whole genomes with AI.** No list of tested claims was found. The questions above are the nearest.

### Linguistics

Checked 2026-12-25. Wikipedia deleted its list of unsolved problems in linguistics, and a deeper search found these.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| [Glottolog](https://glottolog.org), read from [its table](https://github.com/glottolog/glottolog-cldf) | `glottolog` | CC BY 4.0. Its robots.txt allows the pages we link to | 237 language families, 183 languages without a known relative ("isolates") and 119 of which too little is known to tell ("unclassifiable") | Eight of its families are drawers for sign languages, pidgins and the like, and get no page. Neither do five secret vocabularies among the unclassifiable, such as Polari. "Isolate" is its word, and "open" is ours |
| [Verkerk et al. (2025)](https://doi.org/10.1038/s41562-025-02325-z), Nature Human Behaviour | `grammar-universals` | CC BY 4.0, supplement included | 165 of the 191 rules of grammar that it tested on up to 2,226 languages. It supports 60, of which 52 are here | See below |
| [Proposed language families](https://en.wikipedia.org/wiki/List_of_proposed_language_families) on Wikipedia (facts only) | `proposed-language-families` | CC BY-SA 4.0, so only names are read, and the questions are in our words | 30 proposals under consideration and 20 that are "widely rejected", such as Altaic | Family trees are tables within the rows, and a rejected proposal can have one as a branch that is still considered |
| [Open problems in computational historical linguistics](https://doi.org/10.12688/openreseurope.16804.2) (CC BY 4.0) | `priority-lists` | CC BY 4.0 | 10 problems | They are named and not asked |

The rules of grammar are quoted from tables S2 and S4 of the supplement, and the titles are in our words. A rule counts as confirmed when it passes both tests of the study, which is what the study calls supported. With one test it is mixed, and with none it was not found. Left out are:

- **Results that point the other way.** For 6 rules the study finds a clear effect with a minus sign, so the halves go together less often than by chance, or the sign depends on how the rule was coded. It still counts two of them as supported.
- **The same thing asked twice.** 10 rules repeat another one in reverse or in other words. Where two such rules got different results, neither has a page.
- **Rules that nobody could follow.** 6 join several features with "or", and 4 are quoted from a German text of 1926.

**Looked at and not used:**

- **The Universals Archive of Konstanz**, with about 2,000 proposed rules. No license was found, and its interface did not answer. Verkerk et al. tested the ones that can be tested.
- **A copy of Wikipedia's deleted list** at EverybodyWiki. Wikipedia removed it, and much of it has no source.
- **Papers called "challenges" or "open questions"** at Europe PMC, about 230 under CC BY. Going by their titles, and the text of four, all but one describe work to be done, or are about patients or software.
- **Every one of the 8,600 languages of Glottolog.** That a language belongs to a family was hardly ever a question.

### Research on research

Checked 2026-12-25. How research is reviewed, checked, repeated and combined, and how far AI can do it. All of it is CC BY 4.0.

**Open questions,** in `priority-lists`:

| Source | What it gives |
| --- | --- |
| [Tennant and Ross-Hellauer (2020)](https://doi.org/10.1186/s41073-020-00092-1) | 10 questions about open peer review, and 25 of the 46 topics in its table 1. The others repeat a question or say too little alone |
| [Ross-Hellauer et al. (2023)](https://doi.org/10.1371/journal.pbio.3002255) | 3 on open peer review |
| [Valdez et al. (2020)](https://doi.org/10.12688/f1000research.26594.1) | 10 on errors and transparency |
| [Beecher et al. (2022)](https://doi.org/10.1016/j.jclinepi.2022.08.002) | 10 on rapid reviews. The license is the one Europe PMC and OpenAlex give, because the copy at PubMed Central shows only a notice of the publisher |
| [Healy et al. (2018)](https://doi.org/10.1186/s13063-018-2544-4) and [Brunsdon et al. (2019)](https://doi.org/10.1186/s13063-019-3687-7) | 31 on joining a clinical trial and staying in it |
| [Kearney et al. (2017)](https://doi.org/10.1111/hex.12583) | 3 on patients who help to run trials. Its other topics are not worded as questions |
| [Altman et al. (2018)](https://doi.org/10.21428/62b3421f) | 10 on scholarly knowledge, such as how to summarize the strength of evidence |
| [Ding et al. (2026)](https://doi.org/10.48550/arXiv.2608.05179) | 6 open problems of AI that does research, such as independent review |

**Questions that were tested,** in `research-methods`. Each review pools the experiments of others. Titles are in our words, and the finding is quoted.

| Source | What it gives | How it is read |
| --- | --- | --- |
| [Parker et al. (2026)](https://doi.org/10.1002/14651858.MR000013.pub7), Cochrane | 12 of 65 ways to get people to join a trial | "High" certainty is confirmed, or not found where it says "little or no difference". "Very uncertain" is open. Results of low and moderate certainty have no page |
| [Edwards et al. (2023)](https://doi.org/10.1002/14651858.MR000008.pub5), Cochrane | 24 ways to get a questionnaire answered | Only results pooled from ten trials or more. An effect is confirmed when its 95% interval leaves out 1. Without one there is no clear answer, or it is mixed when I² is 75% or more. Left out are results with signs of selection bias, two whose interval ends at 1, and one whose words and number disagree |
| [Bruce et al. (2016)](https://doi.org/10.1186/s12916-016-0631-5) | 7 changes to peer review, such as training and hidden names | As its text puts it. The gain from a statistician is open, because the review asks for it to be repeated elsewhere. Reviewing time is left out, because the abstract and the discussion disagree |

Edwards et al. warn that an average may mean little where trials differ much, so each page shows that difference.

**Looked at and not used:**

- **Without a license that allows quoting:** Dalmia's "Empirical Questions in Metascience", the Trial Forge questions of 2024, the SWAT Store, and Cochrane's reviews on retention (2021) and on training reviewers (2023).
- **With a license that is too narrow:** arXiv 2606.25057 and 2509.14189 (CC BY-NC-SA), 2405.06563 (CC BY-SA), and 2604.27924, 2605.03202 and 2111.07533 (arXiv's own license).
- **Closed to automated readers:** the top 20 on co-production (2026), the open-science list of health psychology, the Royal Society's "Science in the age of AI", and a report from Mainz.
- **Topics and no questions:** the agendas for trial methods (PMC13884582), global health trials (PMC5798175) and reproducibility (PMC13330243).
- **Single experiments** on peer review, such as the one on language models at ICML 2026. One experiment does not settle a question.

### History

Checked 2026-12-25. Only questions that evidence can settle: who wrote something, what a coded document says, where a thing is, whether a find is real.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| [DECODE](https://de-crypt.org/decrypt-web/RecordsList), the database of the DECRYPT project | `historical-ciphers` | No license and no terms are stated, and it has no robots.txt. Its records are open to everybody. Facts and links only, with no picture or text of a document | 2,545 documents in secret writing, mostly letters of diplomats: 1,360 "Decrypted", 385 "Partially decrypted" and 800 "Non-decrypted" | Of its 10,106 records, most are keys, which ask nothing. Authors are typed in by hand, so a doubtful one is left out. "Decrypted" can also mean that the receiver wrote the solution beside the text |
| [Itiner-e](https://doi.org/10.5281/zenodo.17122148), roads of the Roman Empire, September 2025 | `roman-roads` | CC BY 4.0 | 272 roads that are "hypothetical" somewhere on their way, which [its paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC12592351) explains as "identified but not located", and 126 that are "certain" all the way | About 5,500 more are "conjectured", meaning known and drawn as well as the sources allow. About 300 pieces have no two named ends |
| [Open Historical Problems](https://github.com/oliverzink/open-historical-problems) | `historical-problems` | MIT | 73 questions about scanned documents, such as who kept a whaling logbook | The work of one person. Its 16 "solved" entries are that person's answers, which nobody else is known to have checked, so they get no page. Ancient scripts and three famous mysteries have pages already |
| Wikipedia's lists of [missing ships](https://en.wikipedia.org/wiki/List_of_missing_ships) and [missing treasures](https://en.wikipedia.org/wiki/List_of_missing_treasures) (facts only) | `history-lists` | CC BY-SA 4.0, so only names, years and links are stored | 186 ships and 15 treasures | Some treasures are legends, and only "confirmed" ones count. Losses since 1977 are left out |
| Wikipedia's categories of [uncertain authorship](https://en.wikipedia.org/wiki/Category:Works_of_uncertain_authorship), [authorship debates](https://en.wikipedia.org/wiki/Category:Authorship_debates), [archaeological controversies](https://en.wikipedia.org/wiki/Category:Archaeological_controversies) and [archaeological forgeries](https://en.wikipedia.org/wiki/Category:Archaeological_forgeries) (facts only) | `history-lists` | The same | 52 open questions, and 25 forgeries as settled ones | The categories mix in songs, people and fringe claims, so only names in `names.ts` count. Forgeries that some scholars defend, such as the Shapira Scroll, the Getty kouros and the Kensington Runestone, are left out |

A ship or treasure that is found leaves its list and loses its position. It does not turn into "Settled".

**Looked at and not used:**

- **[Grand challenges for archaeology](https://pmc.ncbi.nlm.nih.gov/articles/PMC3903258)**, 25 questions. They are broad, such as why societies collapse, and the paper states no open license.
- **[Dead Sea Scrolls-like fragments](https://lyingpen.uia.no/databases/post-2002frgs/)** that came on the market after 2002, many of them forged. The copy of the data at DataverseNO is closed to robots, and the entries on the project's own site were not gone through.
- **[Electronic Sawyer](https://esawyer.lib.cam.ac.uk)**, on charters of Anglo-Saxon England. Its verdicts on forgery are, as far as we saw, comments by many scholars and not a status. Its terms were not checked.
- **[Lost Plays Database](https://lostplays.folger.edu).** For noncommercial use only, and it turns AI readers away. We do list lost films, so the subject itself would fit. See [the recheck](#sources-ruled-out-checked-again-2027-01-02).
- **[A list of Egyptology problems](https://www.historyandheadlines.com/list-of-unsolved-problems-in-egyptology/) and others like it.** Magazine articles, with no license.
- **Wikidata**, which has "disputed" authors and dates. Its robots.txt closes the query service.

### Humanities, accounting, development and geography

Checked 2026-12-25. Few works in these fields list their open questions, and many questions in them have no answer that evidence could give. The sources below ask who made a work, whether it still exists, or what a paper itself calls open.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| 133 papers under CC BY, found through [Europe PMC](https://europepmc.org) and [OpenAlex](https://openalex.org) | `humanities-questions` | CC BY 3.0 or 4.0, named in each file and checked in the paper or at [Crossref](https://www.crossref.org) | 137 questions: philosophy 28, music 25, religion 15, art 11, development 11, accounting 9, geography 7, literature 7, museums 6, dates 6, history of science 5, culture 2, and five on other subjects | Nearly all questions are in our words, with the sentence of the paper beside them |
| Wikipedia's lists of [lost films](https://en.wikipedia.org/wiki/List_of_lost_films), its four lists of lost silent films from 1910 to 1929, and its list of [rediscovered films](https://en.wikipedia.org/wiki/List_of_rediscovered_films) (facts only) | `lost-films` | CC BY-SA 4.0, so only names, years, directors and links are stored | 972 films with an article of their own: 684 lost, 288 found | Without the lists of silent films, most films of the 1920s would seem found. A year stands beside several rows. "Found" can mean a few minutes of film, and the page says so |
| Wikipedia's [list of anonymous masters](https://en.wikipedia.org/wiki/List_of_anonymous_masters) (facts only) | `anonymous-masters` | The same | 178 artists known only by their work | Its last part is on artists whose names are known by now, and is not read |
| Wikipedia's [list of phantom islands](https://en.wikipedia.org/wiki/List_of_phantom_islands) (facts only) | `phantom-islands` | The same | 74 reported islands that are not there | It mixes in myths, real land under a wrong name and land that may have sunk since. Those are left out by name in `index.ts` |
| 20 of Wikipedia's categories: [problems](https://en.wikipedia.org/wiki/Category:Philosophical_problems) and [paradoxes](https://en.wikipedia.org/wiki/Category:Philosophical_paradoxes) of philosophy, [religious hoaxes](https://en.wikipedia.org/wiki/Category:Religious_hoaxes), [modern pseudepigrapha](https://en.wikipedia.org/wiki/Category:Modern_pseudepigrapha) and [forged documents](https://en.wikipedia.org/wiki/Category:Document_forgeries), doubtful works of music, [literary](https://en.wikipedia.org/wiki/Category:Literary_forgeries) and art forgeries, and lost operas, books and paintings (facts only) | `culture-lists` | The same | 92 open questions and 84 settled ones: philosophy 29, religion 17, music 62, books 49, art 19 | The categories mix in people, novels and thefts of our time, so only names in `names.ts` count |

**How `humanities-questions` was made.** Two searches gave about 8,000 papers with words such as "open question" and "remains unclear" in their summary or text. Claude read those sentences and chose. A question that the paper goes on to answer was left out, and so was one that only announces the paper's own study. The file was copied once, so nothing needs upkeep. Never renumber the questions of a paper, because the number is in the key of the page.

**Still thin:** accounting, development and geography. Another 580 papers on them gave hardly any question that a stranger would ask.

**Looked at and not used:**

- **[100 key research questions for the post-2015 development agenda](https://doi.org/10.1111/dpr.12147).** The best list in its field, under CC BY-NC.
- **The database of American silent feature films of the Library of Congress.** About 11,000 films, most of them lost. A page for each would bury the rest of the arts.
- **Papers whose license Crossref does not confirm,** such as studies on Paul's letter to the Ephesians and on the boy actors of Shakespeare's time.
- **Settled questions of philosophy.** Searched 2026-12-26. No list records them, and only a handful of papers under CC BY speak of a consensus. Molyneux's problem was tested, and the result is still disputed. The PhilPapers Survey counts opinions and is non-commercial.
- **Religious texts that some scholars defend or only suspect,** such as the letters of Leo III and Umar II, the Monita Secreta and who wrote the letter to the Hebrews.
- **Etruscan warriors, the Ludovisi Throne and other forgeries** that have a page already, or that some scholars defend.

### Policy and society, from the fourth review of 2026-12-26

Checked 2026-12-26. The review found crime and policing to be 81% of law and politics, and little on development, housing, cities, migration, media and work. A review of studies says what is known and what is not, so it gives answers as well as open questions.

| Source | Adapter | Terms | What it gives | Trap |
| --- | --- | --- | --- | --- |
| 334 systematic reviews and meta-analyses, found through [OpenAlex](https://openalex.org) | `society-reviews` | CC BY 3.0 or 4.0, by Crossref, Europe PMC or the publisher's copy at OpenAlex | 364 answers: confirmed, likely, mixed, not found, or too little evidence. The largest parts are cities, jobs, behavioral economics, public policy, media, human factors and organizations | OpenAlex can mark a paper as CC BY because its preprint or its data file is. 26 reviews were left out for that, or because we could not vouch for the journal |
| 172 papers under CC BY, found through [Europe PMC](https://europepmc.org) | `society-questions` | CC BY 3.0 or 4.0, by Crossref or the notice in the paper | 193 open questions | Many papers call a question open and then answer it. Those were left out |

**Second round, 2026-12-26.** 96 papers and 20 reviews were added for subjects of mind and society that lacked open questions or settled answers. Each open question was read in its paper first.

**Fourth round, 2027-01-01, a trial of reading reviews in bulk.** It asked how many open questions the review articles of one field hold, and what it costs to get them. The field was psychology without its clinical part, because earlier searches had covered it least.

- **What was searched:** reviews under CC BY in 20 psychology journals, 5,450 by the search of Europe PMC. 977 of them use words such as "open question" or "remains unclear". The search is `ebi.ac.uk/europepmc/webservices`, which its robots.txt allows. The texts are from the open bucket of PubMed Central. The website europepmc.org turns away several AI readers, so its pages were not read.
- **What was read:** 60 of the 977 and 24 of the rest, both drawn by chance. A program took the sentences that call something open. Claude read those, and then the summary and the text around each question that looked good.
- **What it gave:** 19 usable questions. 16 of the 60 papers had one (27%), and 2 of the other 24 (8%). So it pays to read only papers that use those words.
- **What was added:** 9 questions from 8 papers. Left out were 7 from papers of 2013 to 2015, which may have been answered since, 2 on health and 1 on farm animals.
- **Usual reasons to refuse a sentence:** it describes a flaw of a study, it announces what the paper itself then answers, or only a specialist could follow it. One question looked good and was answered in the summary of its own paper, so the summary must always be read.
- **None of the 9 was on the site before,** by a search of its titles for the main words. Whether later papers answer them was not checked.

Volunteers' agents go on from there. `pnpm passages psychology` copied the passages of 100 more reviews for them, the newest first.

**Third round, 2026-12-27, from an outside review.** A wider search, by the words "tutoring" and "culture" in titles of every subject, found 6 reviews on tutoring and 8 on how people differ between cultures. The last are filed under cultural studies, because culture is what they ask about. The review also suggested the sources below, which are not used:

- **Fourteen single papers** on tutoring ([1](https://doi.org/10.3389/frai.2026.1936771), [2](https://doi.org/10.3389/fpsyg.2025.1710453), [3](https://doi.org/10.3389/fpsyg.2020.01610), [4](https://doi.org/10.3389/fpsyg.2026.1745043), [5](https://doi.org/10.3389/fpsyg.2022.833327)), culture ([1](https://doi.org/10.1371/journal.pone.0362889), [2](https://doi.org/10.1371/journal.pone.0358135), [3](https://doi.org/10.1371/journal.pone.0341433), [4](https://doi.org/10.1371/journal.pone.0282776), [5](https://doi.org/10.1371/journal.pone.0247973)), [health records in one Ethiopian town](https://doi.org/10.1371/journal.pone.0357022), [software for ambulance crews](https://doi.org/10.5811/westjem.61934), [unions in the pandemic](https://doi.org/10.1136/bmjph-2024-001756) and [open access in one journal](https://doi.org/10.1007/s00330-019-06389-0). All are CC BY, but each reports one study, one place or one model, and that does not settle a question. The last asks what a review here already answers.
- **[Union elections of the US National Labor Relations Board](https://www.nlrb.gov/reports/graphs-data/recent-election-results),** 35,762 records in the public domain. Each decides about one workplace. In four pages of 100 records, half had 22 voters or fewer, a quarter had fewer than 10, and none had 1,000. Without the name of the employer a page says nothing, as with planning appeals.
- **Two reviews of tutoring** ([1](https://doi.org/10.1080/19345747.2026.2736856), [2](https://doi.org/10.1177/0741932519855079)), because only a preprint or a data file is under CC BY.

**How `society-reviews` was made.** Claude read the summaries of about 500 reviews and chose the questions a stranger might ask. The question is in our words, and the page shows the sentence that answers it.

- **Confirmed:** a clear average effect or link over many studies, with no serious doubt stated.
- **Likely:** few studies, weak evidence, or a small effect that the review itself calls tentative.
- **Mixed:** the answer depends on something, or the studies disagree.
- **Not found:** the review looked for an effect and found none, or found the opposite.
- **Open:** the review says that the evidence does not allow an answer.

A link between two things is asked as a link where the wording allows it, because most of these studies do not test causes. Medical results are left out. Never rename a file or a result, because both are part of the key of a page.

**How `society-questions` was made.** A search for phrases such as "remains an open question" gave about 860 papers in journals on society. Claude read those sentences and chose. All questions are in our words, with the sentence of the paper beside them.

**Looked at and not used:**

- **[What Works for Health](https://www.countyhealthrankings.org/strategies-and-solutions/what-works-for-health)** of County Health Rankings. It turns away automated readers, and its content is not for commercial use.
- **The expert polls of the [Kent Clark Center](https://kentclarkcenter.org).** No reproduction without consent.
- **The case list of the [International Court of Justice](https://www.icj-cij.org).** Not for commercial use.
- **The [guidebook of the Early Intervention Foundation](https://guidebook.eif.org.uk).** Text mining is forbidden.
- **The High-Risk List of the [US Government Accountability Office](https://www.gao.gov/high-risk-list).** It turns away automated readers.
- **Wikipedia's list of territorial disputes.** Marked there as doubtful, and it names no answers.
- **AidGrade.** Behind a check for robots.

**Still thin:** open questions on housing and international relations. Few papers on them name any.

### Provenance, manuscripts and disputed history

Checked 2026-12-26. An outside review found that a few large lists made up most of history and the arts. These sources ask other things, and most of them record answers as well as open questions. All were copied or written once, so nothing needs upkeep.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| Wikipedia's [list of claims for art that the Nazis looted](https://en.wikipedia.org/wiki/List_of_claims_for_restitution_for_Nazi-looted_art) and its articles on [objects that countries ask for](https://en.wikipedia.org/wiki/Art_repatriation) (facts only) | `looted-art` | CC BY-SA 4.0, so only names, years and links are stored | 171 claims and 40 disputes over objects | A return, a payment and a refusal all settle a claim. Rows that give no result are left out. Court cases that moved in 2025 and 2026 were checked in the news, and two that still change every few months are left out |
| [Spoliation Advisory Panel](https://www.gov.uk/government/groups/spoliation-advisory-panel) of the UK | `spoliation-panel` | Open Government Licence | 21 claims against British museums | The answer is the advice of the panel, from the summary of each report |
| [RISM](https://rism.info), the international catalog of musical sources, its [monthly export](https://rism.digital/exports/) | `music-manuscripts` | CC BY 3.0 | 468 manuscripts whose composer is wrong, with the right one, and 173 whose composer is doubtful | Only 22 well-known composers. rism.online turns programs away, so it is linked and never read. Bach and others set the same words more than once, so each question names the manuscript and not the work |
| Wikipedia's lists of common misconceptions about [history](https://en.wikipedia.org/wiki/List_of_common_misconceptions_about_history) and about [arts and culture](https://en.wikipedia.org/wiki/List_of_common_misconceptions_about_arts_and_culture), with the part on words (facts only) | `history-myths` | CC BY-SA 4.0, facts only | 165 old beliefs and what historians say | The questions and the answers are in our words |
| Wikipedia's articles on unidentified people, unexplained deaths, lost ships and planes and the origins of peoples (facts only) | `historical-mysteries` | The same | 129 questions, 48 of them answered | Ordinary crimes of recent decades are left out. A mystery that `open-questions` or `history-lists` has gets no second page |
| Wikipedia's articles on verses that modern Bibles leave out, letters and books under a famous name, disputed documents and plays once given to Shakespeare (facts only) | `doubtful-texts` | The same | 131 questions, 86 of them answered | "Most scholars" counts as an answer only where the article says that nearly all of the field agrees, or names the reason |
| Wikipedia's [list of priority disputes](https://en.wikipedia.org/wiki/List_of_scientific_priority_disputes) and its articles on hoaxes in science (facts only) | `science-history` | The same | 79 questions, 48 of them answered | A priority dispute is settled when documents show who was first |

**Looked at and not used:**

- **[Explaining Human Culture](https://hraf.yale.edu/ehc/)**, tested ideas about human societies. The best source for anthropology, but for teaching only.
- **France's list of recovered art (Rose Valland, MNR).** It is not among the open data of the ministry of culture.
- **Open Restitution Africa.** Its files are non-commercial.
- **The Dutch Restitutions Committee and the Lost Plays Database.** Both turn automated readers away.
- **Regesta Imperii**, on real and forged charters of the Middle Ages. Its robots.txt closes it to us.
- **The Database of Religious History.** CC BY, but its robots.txt closes the interface that holds the answers.
- **Medieval Manuscripts in Dutch Collections.** CC0, but only 13 of 11,749 entries have a doubtful author.
- **The Epigraphic Database Falsae**, on forged Latin inscriptions. It did not answer.
- **Missing aircraft.** One long list of the same question, like the missing ships.

### Second sources for history, museums and conservation

Checked 2026-12-26. Fifteen subjects of the humanities and history fell short of the rule for coverage (SPEC 6.5). Most had one large list and no second source. No large open list exists for them, so these answers come from single papers.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| 72 papers under CC BY, found through [OpenAlex](https://openalex.org) and [Europe PMC](https://europepmc.org) | `culture-answers` | CC BY, checked at [Crossref](https://www.crossref.org), Europe PMC or the journal | 72 answers: museums 9, conservation 9, Roman roads 8, writing systems 7, lost ships 7, historical events 7, film 7, classics 6, doubtful finds 6, manuscripts 6 | The questions and answers are in our words, with a sentence of the paper beside them |
| 18 more papers under CC BY | `humanities-questions` | The same | 18 open questions on museums, dates and seven other subjects | As in the section on the humanities above |
| Wrecks of the [UK Hydrographic Office](https://emodnet.ec.europa.eu/en/extensive-wreck-data-set-now-available-emodnet), through EMODnet | `uk-wrecks` | Open Government Licence v3.0 | 542 named ships that divers or a camera saw, of about 67,000 records | The answer is that the records say so. Names marked as possible or probable, parts of ships and records without a year are left out |
| [Early manuscripts of Isidore's Etymologiae](https://zenodo.org/records/19500206), version 2.3.7, by Evina Steinova | `isidore-manuscripts` | CC BY 4.0 | 507 dates | The whole span of the catalog, with the scholar or book it comes from. The page says "argued", because it is one catalog's date. Dates with a question mark or two choices are left out |

**What counts as an answer.** A wreck or a grave that was identified, a language that was read, or something that was measured counts as settled. Where a paper reads the evidence one way and others may not, the page says "argued", which is neither open nor settled. Tests of materials and studies of visitors are confirmed or not found, and only for what was tested: "Can nanoparticles strengthen decaying Novelda stone?" and not "Do nanoparticles strengthen stone?"

**Filed under more subjects.** Who wrote a text is now also under authorship, and whether an old object is real is also under doubtful finds. The rules are in `parts-by-title.ts`.

**Looked at and not used:**

- **Settled questions of philosophy and ethics.** Not used at first. See the next section for what a proof can settle.
- **The "Most Wanted" list of lost films of the British Film Institute.** Its page is gone.
- **The ship histories of the US Navy.** They could not be reached.
- **The year each script entered Unicode.** When a standard added a script is a fact about the standard. Nobody ever had to settle it, and it says nothing about how old the script is or whether it can be read.

### Ethics and philosophy: what a proof settles

Checked 2026-12-27, from a list of papers that another reviewer gave. The reviewer offered 15 studies for the two subjects. Most ask people what they think.

**The rule.** An experiment on moral judgment, or a survey of what people mean by free will, tells us about people. It does not answer a question of ethics or philosophy, so it is not filed under either. A proof is different. "Can a theory of this kind avoid both conclusions?" has an answer that follows from the conditions, and nobody needs to share a moral view to check it. So `culture-answers` has 16 questions from 15 papers under CC BY that a proof settles: 7 in ethics and 9 in philosophy. A test keeps answers of other kinds out. Each page says that it rests on a proof, and that the paper does not say which condition to give up.

**Open questions of ethics.** The site had more than the four it counted. Eight open questions of philosophy ask what to do or whom to help, such as "May you cause one death to save five people?". A rule in `parts-by-title.ts` files them under ethics too.

**Also added from the list:** a Roman road near Trieste (argued), slips in the statistics of experimental philosophy (a count over 173 papers), the ape bones of Piltdown Man (argued), and more evidence for a page that we had, on who wrote the plays of Molière. The page on who forged Piltdown Man already rests on the study that the list named.

**Looked at and not used:**

- **Ten experiments on moral judgment** (PMC10295682, PMC12561232, PMC11939223, PMC12024003, PMC11200531, PMC12219380, PMC12000318, PMC9925786, PMC11252160, PMC10079665). They describe how money, stress, sadness, status or a chatbot sway what people call right. They are single studies, most with one or a few hundred people, and do not touch the moral question.
- **Three studies of what people believe about free will and moral dilemmas** (PMC12423183, PMC10457219, PMC9336125). The same reason. The first is about how to measure, and says that a verdict would be premature.
- **How experimental philosophers report their statistics** (PMC8550012). A description of 134 papers with advice, not a question that was open.
- **What viewers think of women in Bollywood films** (PMC12935684). One survey of 300 young people who were not drawn at random.

### Wars, World Bank projects and UK competition cases

Checked 2026-12-26, from a list of sources that another reviewer gave. None of these is a scientific result. The pages say that an office decided or rated something, and by which word.

| Source | Adapter | Terms | What it gives | How it is read |
| --- | --- | --- | --- | --- |
| [UCDP Conflict Termination Dataset](https://ucdp.uu.se/downloads/), version 4-2024 (Kreutz 2010) | `armed-conflicts` | CC BY 4.0 | 568 periods of war since 1946, 61 of them still fought in 2024 | One page for each period of fighting. 52 periods that end without a stated outcome are left out. "Low activity" is worded as fading, not as peace, and the page names the next period of the same conflict |
| [IEG project ratings](https://financesone.worldbank.org/ieg-world-bank-project-performance-ratings/DS00053) of the World Bank | `world-bank-projects` | CC BY 4.0 | 563 of 12,747 projects | Only projects whose name states one of eleven subjects, such as tourism or floods. Old names that were cut short are left out. The latest rating counts. A rating does not show an effect, and every page says so |
| [Cases of the UK Competition and Markets Authority](https://www.gov.uk/cma-cases), through the search of GOV.UK | `uk-competition-cases` | Open Government Licence 3.0 | About 1,410 mergers and 100 consumer cases | A merger that was cleared, cleared on terms or blocked is settled. One that was given up, sent on or not covered by the law gets no page. The question about a consumer case never says that the company broke the law |

**Looked at and not used:** the [appeal decisions of the Planning Inspectorate](https://acp.planninginspectorate.gov.uk). Each of the roughly 25,000 decides whether one address may build something. Without names and addresses, which we would leave out, a page would say nothing to a reader.

## Key solved problems of any age

Checked 2026-12-24. Whoever solved them, and whenever.

| Source | Adapter | What it gives | Trap |
| --- | --- | --- | --- |
| [Kourovka Notebook](https://arxiv.org/abs/1401.0300), as data in [UnsolvedMath](https://huggingface.co/datasets/ulamai/UnsolvedMath) (CC BY 4.0) | `kourovka` | 629 problems in group theory from its archive of solved ones, with who posed and who solved them | The notebook itself has no license for reuse, so its wording is not stored. 176 more are confirmed by its editors, many of them preprints from this year, and are left out |
| Wikipedia on [Hilbert's](https://en.wikipedia.org/wiki/Hilbert's_problems), [Smale's](https://en.wikipedia.org/wiki/Smale's_problems), [Thurston's](https://en.wikipedia.org/wiki/Thurston's_24_questions) and [Simon's](https://en.wikipedia.org/wiki/Simon_problems) problems (facts only) | `famous-lists` | 41 solved entries, with a question in our words | Entries for 2026 are recent claims, so nothing after 2023 counts |
| [Nobel Prize in Physics](https://www.nobelprize.org/about/developer-zone-2/) (CC0) | `nobel-physics` | 101 discoveries and theories since 1901, with a question in our words | A prize honors work and does not say that a question is settled, so it has a headline of its own. The prize for 1938 names new elements that were not |
| [Nobel Prize in Chemistry](https://www.nobelprize.org/about/developer-zone-2/) (CC0) | `nobel-chemistry` | 62 discoveries and theories, with a question in our words except in biochemistry | Many prizes honor a method or a material, which answers no question. The structures of 1927 and 1928 were later found wrong |
| [Nobel Prize in Physiology or Medicine](https://www.nobelprize.org/about/developer-zone-2/) (CC0) | `nobel-medicine` | 103 discoveries. The rules for medicine hold, so titles are the prize's own words | Lobotomy (1949) and a parasite said to cause cancer (1926) are discredited, and other treatments were given up. `names.ts` lists what is left out and why |

**Read, and not used:**

- **The rest of UnsolvedMath**, from workshops of AIM and Oberwolfach and from lists by single authors: about 850 entries it calls solved. Its own notes on some of them still say open. Its solved Erdős problems are the ones we already read at their source.
- **The solved entries of the [Open Problem Garden](https://www.openproblemgarden.org/).** Of 31, about a third are one author's questions about their own theory. Its open entries are under [Open Problem Garden](#open-problem-garden).
- **UnsolvedPhysics.** Open questions that a model drew from papers, and almost none solved.
- **Milestones atlas.** Most of it comes from Formal Conjectures and the Erdős problems, which we read at their source.
- **Prize in Economic Sciences in Memory of Alfred Nobel**, from the same source. Nearly all of its 58 years honor a theory, a method or an analysis, and economists still argue about several. "Accepted by the field" would claim too much.
- **[Timeline of fundamental physics discoveries](https://en.wikipedia.org/wiki/Timeline_of_fundamental_physics_discoveries) and list of experiments.** Discoveries stand beside inventions, proposals and models that were given up.

## Open Problem Garden

Checked 2026-12-29, entry by entry. The [Garden](https://www.openproblemgarden.org/) is a wiki that nobody has kept up for years, so its word "open" is no evidence. The adapter `open-problem-garden` holds 58 of its questions, almost all about graphs. Its text is under the GNU Free Documentation License, so nothing is copied: the questions are in our words. Its `robots.txt` asks for ten seconds between pages, and the site itself is not read again.

An entry got a page when all of this held:

1. Somebody other than the person who posted it treats it as a question, in a paper that exists and is about it.
2. For a question still open or claimed, a paper from 2024 or later says where it stands. That paper, and not the Garden, decides what the page says.
3. No page here asks the same. A trial run on a copy of the data and a search by keyword found the last five.

| What the newest papers say | Questions | What the page says |
| --- | --- | --- |
| Settled | 13 | Settled, by the word of a paper in a journal or at a conference, or of a paper by others about the proof |
| Claimed by one group, and we found nobody else who checked it | 14 | A claim with no check on record. For Ryser's conjecture and the fractional Hadwiger conjecture it comes from `openai-math` |
| Open | 31 | Listed as open, by the word of that paper |

**Left out:**

| Entries | Why |
| --- | --- |
| About 290 | Advertising |
| About 30 | One author's questions about their own theory of funcoids and reloids |
| Those that have a page already, among them reconstruction, Hedetniemi, Sidorenko, Gyárfás–Sumner, Reed, Berge–Fulkerson, graceful trees, the union-closed sets conjecture, Rota's basis conjecture, the lonely runner, Hilbert–Smith, KPZ universality and the Millennium problems | The same question |
| Five found in the trial run: 4-connected toroidal graphs, finite congruence lattices, Sabidussi's conjecture, Stanley's question on trees, strong coloring | Formal Conjectures or VibeMathed lists them. OpenAI's answer on finite lattices is now linked to the page we had |
| Closing lemma and stability in higher smoothness, Palis, unit vector flows, circular embedding, a strong 5-cycle double cover, hypercube saturation, knapsack in 2^(n/3) steps, squarefree Mersenne and Fermat numbers | The newest papers disagree, are not reviewed, or are about another form of the question |
| T-joins, Kelmans, Hoàng–Reed, Jones, Jackson, double-critical graphs, triangle-free strongly regular graphs, Graham's tree sequences, oriented colorings of planar graphs, fatness of polytopes, empty hexagons, planar continua, torsion in the homology of subsets of space, homology spheres, recognizing the 4-sphere, words in 2-knot groups, order-invariant queries, random 3-SAT, derandomizing AM and similar ones | No recent paper that we could read says whether it is still open |
| Acyclic 5-choosability of planar graphs | The only recent paper is in a journal that we could not confirm reviews its papers |
| Decomposing a k-arc-strong tournament | Its newest paper proves nearly all of it, and the Kelly conjecture is the rest |
| Partial list coloring and other small ones | Settled long ago, and little known |

Two more things to know:

- **The Lean files of Left to Solve for these entries are not used.** It has "disproofs" of the Bermond–Thomassen conjecture and of Mader's conjecture that contradict papers of December 2026. The formal statements probably differ from the conjectures.
- **The disproof of the Erdős–Guy conjecture** is about their exact formula. The Garden states a weaker form, about the limit, and the page asks about the formula.

## Prize, priority and conference lists

Checked on 2027-01-01: places where researchers announce problems. That means prizes and grand challenges, the priorities of funders, and the problem sessions of workshops and conferences. No paid AI text was written. The question titles of `workshop-problems` and `prize-problems` are in our words.

**Added.**

| Source | What it gives | License |
| --- | --- | --- |
| `workshop-problems`: [American Institute of Mathematics](http://aimpl.org/), problem lists of its workshops | 157 of 3,409 problems, from 56 lists, quoted. Its certificate has expired, so links go to an archived copy | CC BY-SA 3.0 |
| `workshop-problems`: six collections on arXiv ([2310.18163](https://arxiv.org/abs/2310.18163), [2409.07216](https://arxiv.org/abs/2409.07216), [2411.10046](https://arxiv.org/abs/2411.10046), [2503.18274](https://arxiv.org/abs/2503.18274), [2511.02892](https://arxiv.org/abs/2511.02892), [2604.04763](https://arxiv.org/abs/2604.04763)) | 37 problems, in our words, because the formulas of the PDF do not copy well | CC BY 4.0 |
| `workshop-problems`: open problems of the [Conference on Learning Theory](https://proceedings.mlr.press/) | 18 of 75 problems. Title, authors and link only | The authors keep their rights |
| `cancer-questions`: [Provocative Questions](https://www.cancer.gov/about-nci/organization/cssi/resources/evaluation-reports/nci-pq-final-report-2020-for-web-508.pdf) of the National Cancer Institute, 2011 to 2018 | 34 questions, quoted, each in its last wording | Public domain |
| `prize-problems`: [Cooperative Computing Awards](https://www.eff.org/awards/coop) | Two primes found, two still wanted | CC BY |
| `prize-problems`: [RSA numbers](https://en.wikipedia.org/wiki/RSA_numbers) | One page for all 54 numbers, 26 of them factored | Facts only |

**A list that calls a problem open is no evidence that it still is.** Most of these lists are never updated. So each of the 212 problems of `workshop-problems` was searched for at OpenAlex, in papers since 2019: 19 turned out to be settled, and 28 have a claimed answer, most of them from the second half of 2026. Settled means a paper in a journal or at a conference, or a note of the list itself about the answer. A preprint is a claim.

**Left out of the lists above.**

- **American Institute of Mathematics, 3,252 problems.** Most ask to find, study or classify something, use symbols that only the workshop explains, or are answered. Of those that were first chosen, 12 went out after the search: the K(π,1) conjecture for Artin groups, the billiard flow on the triangle with sides 3, 4 and 5, round handles and links, surface groups and quasi-circles, maps of Hilbert space without distortion, and the walk on triangulations of a polygon, because newer papers may answer them or the question asks for a rate. The Sierpiński carpet and Loewner spaces, because the answer follows from a newer paper only by our own reasoning. Rational curves on a quintic threefold, because the list words it wrongly. Points on elliptic curves, because its note contradicts itself. The factorization of modular categories, because its note gives no source. The mean width of a simplex, the torsion of free-by-cyclic groups and Turán's density conjecture have a page already.
- **The arXiv collections.** Strong edge colorings of cubic graphs, because the paper words it in two ways that differ. Colorings of the integers modulo a power of two, because a newer paper answers part of it. Chain rank of semigroups, because the only answer is by an author without a name. Problems that ask for a construction or a bound, and three that Formal Conjectures has.
- **Conference on Learning Theory, 57 problems.** They ask for a rate or an algorithm and have no yes or no, or it is unclear whether a newer paper answers them.
- **National Cancer Institute, about 20 questions.** They ask for a tool or a method, such as better imaging, or for how to run care. One asks about doses, which our rules hold back.

**Left out whole.**

| Source | Reason |
| --- | --- |
| [Cancer Grand Challenges](https://cancergrandchallenges.org/) | Its terms forbid storing or reproducing the text |
| [XPRIZE](https://www.xprize.org/) | All rights reserved, and its goals are contests, not questions |
| [Gates Foundation Grand Challenges](https://gcgh.grandchallenges.org/) | All rights reserved. 254 calls for grants, not questions |
| evaluation.gov, learning agendas | The dashboard is gone (404) |
| Learning agendas of the EPA and the NRC | Questions about how the agency runs |
| NIOSH and other lists on cdc.gov | Access denied to programs |
| FDA Human Foods Program, research needs | 20 to 25 needs for data and methods, not questions with an answer |
| Strategic plans of NSF, NOAA, USGS and USDA | Areas of work, not questions |
| challenge.gov | The site was replaced and has no list of past challenges |
| Longitude Prize | The connection failed |
| Kaggle, ARC Prize, Vesuvius Challenge, Hutter Prize | Contests for a score, with no question that gets settled |
| DARPA's mathematical challenges | No official list found |
| Wolfram's Rule 30 prizes | Formal Conjectures has them |
| MathWorld's list of prize problems | Proprietary, and the prizes are here from Clay and others |
| IWOCA open problems | The pages are gone (404) |
| Peter Cameron's problems of the British Combinatorial Conference | The server closes the connection. The newest ones are in arXiv 2409.07216 |
| American Mathematical Society, International Association of Mathematical Physics | Their robots.txt reserves the content |

**Found, and not assessed yet.** Problem sessions in the Oberwolfach Reports, the problem column of the EMS Magazine, the Certicom and TU Darmstadt challenges in cryptography, a list of past prizes at AI Impacts, and nine more collections on arXiv under CC BY: 2312.07754, 2312.03907, 2504.20539, 2603.29571, 1703.04931, 1901.10122, 2405.03641, 2505.01143 and 2410.09897.

### Lists that volunteers' agents found, first round, 2027-01-01

Agents of volunteers look for lists since that day, and each find is read before anything is added. These seven were added to `priority-lists`, all under CC BY 4.0. Numbers are the questions used and the questions in the paper.

| List | Used | Left out of it, and notes |
| --- | --- | --- |
| [Climate change and water in the Upper Indus Basin](https://doi.org/10.1029/2021EF002619), 2022 | 87 of 100 | What governments should do, and questions that need the text around them |
| [Marine heatwaves around the UK](https://doi.org/10.1038/s44183-025-00171-0), 2025 | 28 of 40 | How to use social media for research, and what is known already |
| [Medically unexplained symptoms, the Netherlands](https://doi.org/10.1016/j.jpsychores.2024.111890), 2024 | 19 of 37 | Close copies of the British list on the same subject, which was here before |
| [LGBTQIA+ perinatal care](https://doi.org/10.21203/rs.3.rs-10867771/v1), 2026 | 20 of 24 | When to pause hormones. It is a preprint: when the article comes out, change the DOI and keep the file name |
| [Medicines for older adults with type 2 diabetes](https://doi.org/10.1016/j.diabres.2026.113430), 2026 | 14 of 23 | Two groups ranked nearly the same questions |
| [Social needs of emergency patients](https://doi.org/10.5811/westjem.2022.11.57293), 2023 | 6 of 9 | The three ranked low or too vague |
| [Cancer in teenagers and young adults](https://doi.org/10.1111/hex.13276), 2021 | 10 of 10 | The paper is about other questions, and repeats the ten in its tables |

Left out:

- **The list is a picture or only a set of topics:** [cystic fibrosis, second top ten](https://doi.org/10.1136/thorax-2023-220100), [idiopathic intracranial hypertension](https://doi.org/10.1136/bmjopen-2018-026573) and [rice](https://doi.org/10.1017/sus.2024.17).
- **One author's own questions, many of which take a benefit for granted:** [100 questions about Bitcoin's energy use](https://doi.org/10.3390/challe14010001).
- **All rights reserved, or personal use only:** the Scottish and East Midlands archaeological research frameworks, Mount Vernon's spurious quotations, the South American Classification Committee, XPRIZE, Galtung's hypotheses on foreign news, and the table on [Heteroptera](https://pmc.ncbi.nlm.nih.gov/articles/PMC2880160/).
- **No license stated:** the [2002 MTNS problem book](https://perso.uclouvain.be/vincent.blondel/op/opmtns.pdf) and the book *Open Problems in Mathematical Systems and Control Theory*.
- **Terms that contradict each other:** [critical care of burns](https://doi.org/10.1016/j.bjps.2026.03.026). A university library gives its copy as CC BY, while the paper and its publisher reserve all rights.
- **A license without changes or without commercial use:** priorities for digital technology in mental health care (CC BY-NC-ND), the review of Aegean scripts (CC BY-NC-ND), and the research agenda of Brazil's health ministry (CC BY-NC-ND).
- **Answers to common questions, with nothing that was ever in doubt:** the FAQ pages on NMR, corrosion, FFTW, freezing food, green roofs, battery storage, steel and ResStock. Since then the job asks for questions that were in doubt and were tested.

### Lists that volunteers' agents found, second round, 2027-01-01

The open licenses among the first 323 finds were read next. These eight were added to `priority-lists`, all under CC BY.

| List | Used | Left out of it, and notes |
| --- | --- | --- |
| [Helpful microbes in buildings and cities](https://doi.org/10.1128/msphere.00619-25), 2025 | 26 of 40 | Questions about how to plan a project |
| [Microchimerism](https://doi.org/10.1002/advs.202514969), 2025 | 51 of about 72 | Further parts of a question, and ones that need the text around them |
| [Politics at work](https://doi.org/10.1026/0932-4089/a000472), 2026 | 21 of 32 | Questions with more than one subject |
| [Whales, dolphins and porpoises](https://doi.org/10.3354/esr00655), 2015 | 13 from 15 themes | One question for most themes. The paper names no version of its CC BY license |
| [Chemicals that missions bring to Mars](https://doi.org/10.1021/acs.est.5c15572), 2026 | 9 of 10 | |
| [Multiple myeloma](https://doi.org/10.1186/s40900-023-00476-9), 2023 | 8 of 10 | How to stop or combine medicines |
| [Mapping the seafloor by sound](https://doi.org/10.3389/frsen.2024.1484283), 2025 | 7 of 104 | Most are for specialists only, and the full list is in a supplement |
| [How coastal habitats are connected](https://doi.org/10.1038/s44183-025-00128-3), 2025 | 6 of 29 | Most are topics, not questions |

Left out:

- **Topics, not questions:** research priorities for [dyslexia](https://doi.org/10.1002/dys.70004) and [vulvodynia](https://doi.org/10.1177/17455057251378957), the [survey on AI reliability and security](https://arxiv.org/abs/2505.21664), and the horizon scan on pesticides at the Great Barrier Reef.
- **An editorial of one journal:** the eight open questions for systems ecology.
- **About one medicine:** the open questions on [sleep and obesity](https://doi.org/10.1007/s44470-026-00130-7).

### Lists that volunteers' agents found, third round, 2027-01-01

The remaining finds with an open license and questions written as questions were read next. These nine were added to `priority-lists`, all under CC BY.

| List | Used | Left out of it, and notes |
| --- | --- | --- |
| [Crops that turn wild](https://doi.org/10.1002/ppp3.10367), 2023 | 34 of 54 | Questions on methods and terms, and ones with several parts. Places count through its seven lists |
| [The global ocean](https://doi.org/10.3389/fmars.2014.00036), 2014 | 32 of 67 | Questions on how to govern or decide. The paper names no version of its license |
| [Single-ventricle heart conditions](https://doi.org/10.1017/S104795111800224X), 2018 | 28 of 30 | When an operation is futile, and one that the list on congenital heart disease has |
| [Chemicals in the environment in Europe](https://doi.org/10.1002/etc.4205), 2018 | 18 of 22 | Questions on sharing data and on telling people about risk |
| [Young sea turtles](https://doi.org/10.3354/esr00916), 2018 | 18 of 20 | Two on how to manage them. The paper names no version of its license |
| [Healthy seas and the people who live by them](https://doi.org/10.3389/fmars.2020.00005), 2020 | 15 of 46 | How to persuade or organize people. Only the first question of each entry is used |
| [Lung cancer screening of veterans](https://doi.org/10.1111/hex.13401), 2021 | 9 of 20 | Questions on how one health system is run |
| [Menstrual health in poorer countries](https://doi.org/10.1080/16549716.2023.2279396), 2023 | 8 of the ranked 94 | Ones on how governments should organize it |
| [Information before breast cancer surgery](https://doi.org/10.1007/s10549-024-07413-8), 2024 | 5 of 10 | How staff should support patients, and whether to offer an operation |

Left out:

- **What to do, not what is true:** the [100 opportunities for ocean research](https://doi.org/10.3389/fmars.2020.00576), nearly all "how can we best", and the top 10 on [accountable health institutions](https://pmc.ncbi.nlm.nih.gov/articles/PMC6263024/).
- **About a research method:** the 18 questions of historical ecology.
- **A part of a source we have:** the research interests of the Maritime and Coastguard Agency belong to `uk-research-questions`.

### Lists of settled questions that volunteers' agents found, 2027-01-01

Of the finds on settled questions, 88 state an open license. They were gone through by title, license and description, and only the ones named below were opened.

**Added:** an [umbrella review of ten common bone and joint operations](https://doi.org/10.1136/bmj.n1511), CC BY, in `health-reviews`, with three questions. The review does not grade those three, so two give "some evidence" and one stays open. Left out of it: six operations where trials showed no clear benefit, since that gives no answer under our rules, and hip replacement, which no trial has compared with other care.

**Added later the same day:** [What Works in Conservation 2021](https://doi.org/10.11647/OBP.0267), as `conservation-actions`. Panels of experts rate what the studies show about each action that should help wildlife.

- **License.** CC BY 4.0, on the copyright page of the book, commercial use included. The website of the project behind it, Conservation Evidence, has other terms (noncommercial, no AI readers). Nothing was read from it, and no page links to it.
- **The copy.** The publisher's site asks for a check that a person is reading, so it was not used. The publisher's distributor also keeps the book [at the Internet Archive](https://archive.org/details/c79ca878-a17e-4ca5-929f-3b417bcc8d9c), which lets programs read it.
- **Used:** the 1,423 rated actions of all 15 chapters. Beneficial (99) is found, likely to be beneficial (405) is a candidate, and a trade-off between benefit and harms (95) is mixed. Unlikely to be beneficial (45) is unlikely, and likely to be ineffective or harmful (32) is not found. Unknown effectiveness (747) is open.
- **Left out:** about 1,100 actions for which the book found no study, and 17 that have studies but no rating. Nobody has judged those.
- **Dates.** Each chapter counts from the year of its rating, 2014 to 2021, not from the year of the book.
- **Counting.** The entries are a collection, `wildlife-actions`. They count in small groups, by the heading in the book and then by chapter.

Left out:

- **We have them already:** the 396 medical reversals, the Spoliation Advisory Panel, Formal Conjectures and Countermeasures That Work.
- **IARC Monographs.** All rights reserved, as noted before. The find was wrong to count as open.
- **Screening of 52 chemicals for effects on hormones, US EPA.** The page lists only files, and each verdict is inside a long report from 2015.
- **Pages of advice or facts:** earthquakes, acupuncture, dental fillings, forests, genetics, volcanoes and landslides.
- **The hypotheses of one survey:** papers on chatbots, mobile banking, accounting software, burnout and teamwork.

Not used yet, and worth another look: [28 practices that help autistic children](https://doi.org/10.1007/s10803-020-04844-2) and the [open and answered problems on the Wiener index](https://arxiv.org/abs/2303.11405), both CC BY.

### Ten subjects that were close to being a field, 2027-01-02

The search was for aging, soil and forestry, media, biomedical engineering, semiconductors and nanotechnology, demography and migration, astrobiology, human-computer interaction, fluids and acoustics, and cybersecurity. Each needed about 100 problems, a tenth of them open and a tenth settled, from two sources with five each. Much was here already and stood only under another subject, so `ALSO_BY_TITLE` now files it under both.

Added, all CC BY 4.0, checked at Crossref, PubMed Central or arXiv:

| Source | What it got |
| --- | --- |
| `priority-lists` | [Extended reality in healthcare training](https://doi.org/10.1186/s41077-026-00409-y), 23 questions. [Creativity with computers](https://doi.org/10.3390/jintelligence13080103), 15. [Origins of life](https://doi.org/10.1089/ast.2015.1113), 20. [Models of migration](https://doi.org/10.1007/s10680-015-9362-0), 5. [Formal verification and the people who use it](https://arxiv.org/abs/2111.08209), 5 |
| `computing-papers` | 16 more questions on attacks and defenses from [Open Problems in Technical AI Governance](https://arxiv.org/abs/2407.14981), which the source already read |
| `society-reviews` | 8 reviews of migration, widowhood, parenthood and births |
| `physical-reviews` | 8 laboratory and sample studies on life beyond Earth, and 6 reviews of noise and voice |
| `computing-reviews` | 8 reviews of games, chatbots, touchscreens and virtual reality |

Left out because of the license:

- **Noncommercial or share-alike:** the review of [family policy and fertility](https://doi.org/10.1111/padr.12431) (CC BY-NC-ND), arXiv 2609.08810 (CC BY-NC-SA) and 2611.12100 (CC BY-SA), and the WHO research agenda on health, migration and displacement (CC BY-NC-SA).
- **arXiv's own license only:** 2505.02077, 2609.23894, 2608.03520, 2411.01604, 2612.11468, 2504.02109 and 1802.07228.
- **None stated, or all rights reserved:** a list of common questions on SETI, the loneliness agenda of the British Geriatrics Society, and Communicating Science Effectively. [PMC7015304](https://pmc.ncbi.nlm.nih.gov/articles/PMC7015304/) names no version of its license and is about one site.

Left out because of what they say:

- **No questions that stand alone:** arXiv 2607.06608 (headings only) and 2609.16675 (three rhetorical ones), and the [agenda on trusted autonomy](https://pmc.ncbi.nlm.nih.gov/articles/PMC4867784/), which asks how to design things in its own terms.
- **About one place or service:** [digital health around birth in British Columbia](https://pmc.ncbi.nlm.nih.gov/articles/PMC11826941/).
- **No clear answer in the paper's own words:** the reviews of [immigration and innovation](https://doi.org/10.1007/s41996-023-00135-x), of [what drives migration](https://doi.org/10.1007/s12134-023-01091-z), and of [child marriage](https://pmc.ncbi.nlm.nih.gov/articles/PMC8845223/), which says that evidence on causes is severely limited.
- **Only a correlation:** the reviews of smartphone addiction.
- **Medicine, which has stricter rules:** [migration and psychosis](https://doi.org/10.1017/s0033291719000035).
- **One study that answers its own question, which nobody repeated:** PMC10587819, PMC4954671, PMC12415247, PMC11617814, PMC9463683, PMC6964653, PMC13493869 and PMC7889673.
- **Wind turbines and health,** [a review of 2014](https://doi.org/10.1371/journal.pone.0114183): `physical-reviews` has one on the same question.

Not read, because neither the text nor the abstract could be opened: 10.1016/j.labeco.2025.102815 (immigration and wages), 10.1016/j.dr.2021.100959 and 10.1111/padr.12717. Not assessed yet, and CC BY: the [agenda on infodemics](https://doi.org/10.2196/30979), a [horizon scan](https://doi.org/10.1007/s11948-025-00546-z), [homecare for older people](https://doi.org/10.1111/hsc.13991) and the articles of soils4europe.

### Sources ruled out, checked again, 2027-01-02

An outside reviewer proposed 33 sources that this file had already left out. The terms, `robots.txt` and data of each were read again where they could be reached. Nothing was added. Sites that refuse programs (IEA, IUCN, ECHA, the College of Policing, the IPCC) were read in stored copies. The terms page of the Materials Project could not be opened, the license of PharmGKB is known only second-hand, and the files of TPTP were not read a second time.

**Our reason was wrong or is out of date:**

- **[CPIC](https://github.com/cpicpgx/cpic-data/blob/main/LICENSE.md)**, on genes and how drugs work. Its content is CC0. Its [API](https://api.cpicpgx.org/v1/pair_view) answers programs and its `robots.txt` closes nothing. It has 574 pairs of a gene and a drug: 135 at level A, A/B or B, where a change in prescribing is advised or possible, 435 at B/C, C, C/D or D, where it is not or the level is mixed, and 4 retired. 255 of the levels are provisional. The rules on medicine hold, so no page may ask about a dose. The newer site, ClinPGx, closes itself to Claude's crawler, and its data policy could not be read.
- **[Stock SMART](https://apps-st.fisheries.noaa.gov/stocksmart)** of NOAA. Work of the US government, with XLS, JSON and CSV files. NOAA also keeps [a copy on GitHub](https://github.com/NOAA-EDAB/stocksmart), renewed weekly. On 2026-12-26 it held 432 stocks. In the latest assessment of each, 216 have an amount of fish compared with the limit, 29 of them below it. 142 have no such figure against a limit or a target. The word "overfished" itself is only in the quarterly PDF files, so a page may state the comparison and not the official status.
- **[IEA Clean Energy Technology Guide](https://www.iea.org/data-and-statistics/data-tools/etp-clean-energy-technology-guide).** Its page says CC BY 4.0 and offers a CSV of 640 technologies, updated 2026-07-24. Our old reason quoted the terms for other material. The site turns away programs, so a person would have to download the file. How ready a technology is does not say by itself what is settled. **Not checked:** the file.
- **[World Atlas of Language Structures](https://github.com/cldf-datasets/wals).** CC BY 4.0, 76,475 values. It can be read. They are single facts about languages, like those of Grambank, which we have, so it adds little.

**The reason changed, and the source stays out:**

- **Education Endowment Foundation.** Its site now answers programs. Its [terms](https://educationendowmentfoundation.org.uk/terms-and-conditions) forbid commercial use and changes to the material.
- **Lost Plays Database.** Its [terms](https://lostplays.folger.edu/Copyright_Info) allow noncommercial use, and `robots.txt` closes it to Claude's crawler. **Worth asking.**
- **J-PAL.** `robots.txt` allows reading, and no license was found anywhere on the site.
- **International Court of Justice.** Its [disclaimer](https://www.icj-cij.org/disclaimer) bars commercial use. Which cases are pending or decided is public, and [Wikipedia lists them](https://en.wikipedia.org/wiki/List_of_International_Court_of_Justice_cases). That way in, facts only, was not tried.
- **Paleobiology Database.** `robots.txt` still closes the API, although the API's own page invites programs. The Encyclopedia of Life puts [a copy on Zenodo](https://zenodo.org/records/20059160) under CC BY 4.0. Zenodo refused the download that day (error 429), so **it is not known** whether the opinions on names are in it. **Worth asking its team.**
- **PhilPapers Survey.** No license for the data was found on the survey's own pages. The [paper](https://philarchive.org/archive/BOUPOP-3) is CC BY-NC-ND, and a [copy of the data](https://huggingface.co/datasets/gmpj/philpapers-survey-2020) by someone else says CC BY-NC. It counts opinions.
- **Minor Planet Center.** `robots.txt` now names Claude's crawler. A provisional name means that an object waits for a number, and not that anyone doubts it.
- **ECHA.** Its [legal notice](https://echa.europa.eu/legal-notice), read in a stored copy, allows reuse with credit and forbids automated extraction and copies of large parts.

**The reason holds:** 3ie, Metaculus, NICE, WHO's living guidelines (WHO publishes under CC BY-NC-SA), PharmGKB, IARC, IUCN, the College of Policing (noncommercial license), the Kent Clark Center, the Rembrandt Database, GNoME (CC BY-NC), OQMD (CC BY, but `robots.txt` closes everything), the Materials Project, the Cochrane Library, the IPCC's report text, TPTP, the Complexity Zoo, ARC-AGI-2 (also noncommercial), the Vesuvius Challenge (data CC BY-NC) and NIST's constants. The two disputes among constants that the reviewer named, the strength of gravity and the life of the neutron, have pages. So does the Reproducibility Project: Cancer Biology, mostly: OSF still refuses programs, and FLoRA has its repeats of 22 papers.

### Eight sources from an outside list, 2027-01-02

Terms, `robots.txt` and data were read on 2027-01-02. Added:

| Source | ID | License | Size and what it says | Notes |
| --- | --- | --- | --- | --- |
| [Interventions Testing Program](https://phenome.jax.org/projects/ITP1) of the US National Institute on Aging, in the Mouse Phenome Database | `lifespan-trials` | Contributors [waive their copyright](https://phenome.jax.org/about/termsofuse) | 61 compounds, 17 with a difference in how long mice live | The page shows a p-value of at most 0.05 and not which way the difference goes, so the question is whether a compound changes the span. No difference found is "no clear answer", because a small effect can be missed. The page asks robots to follow none of its links, and only this page is read |
| [Recalls of medical devices](https://open.fda.gov/apis/device/recall/) at openFDA, the most serious class | `device-recalls` | CC0 | About 970 recalls since 2012, 126 of them with no cause found yet | A recall that ended while the list still says "under investigation", or gives "Other" as the cause, has no page |
| [GRAS notices](https://www.hfpappexternal.fda.gov/scripts/fdcc/index.cfm?set=GRASNotices) of the FDA | `gras-notices` | Work of the US government | 1,375 notices on about 970 substances. 796 with no questions from the FDA, 30 under review | In place of the EU's reviews, see below. A notice that the company took back counts as no clear answer, and not as open or settled. "No questions" is not an approval, and each page says so |
| [Stock assessments of ICES](https://standardgraphs.ices.dk/) | `ices-fish-stocks` | CC BY 4.0, by its [data policy](https://www.ices.dk/data/guidelines-and-policy/Pages/ICES-data-policy.aspx) | About 220 stocks in the Northeast Atlantic, compared with the mark that its advice uses | Where a stock is looked at in parts that differ, the answer is mixed |
| NOAA's [Status of Stocks 2025](https://www.fisheries.noaa.gov/s3/2026-10/2025-sos-stock-status-tables.pdf) | `us-fish-stocks` | Work of the US government | 483 stocks, 42 overfished, 223 not, 218 unknown | Copied once from the tables of the yearly report, because only they give the official word. Stock SMART holds figures for 277 of its 432 stocks and says itself that they are not the official status |
| [Supreme Court of the United States](https://www.supremecourt.gov/opinions/slipopinion/26) | `us-supreme-court` | Work of the US government | 438 decided cases since 2018 and 20 that were heard and wait | The Court's own sentence on what it held is quoted. Urgent requests, cases sent back without an answer and ties are left out. Questions that it has agreed to hear are only in PDF files |
| [NUBASE2020](https://doi.org/10.1088/1674-1137/abddae) | `near-stable-nuclides` | CC BY 3.0 | 67 atoms that count as stable and could decay, 22 that were caught decaying over more than a trillion years | Copied once. Which isotopes have been made is left out, because several were found after 2020 |

Left out:

- **EFSA on additives and novel foods.** [OpenFoodTox 3.0](https://zenodo.org/records/19388272) is CC BY-ND 4.0, which bars a changed version, and not CC BY as the list said. The Open EFSA interface turns programs away. No list with a verdict for each substance was found. The Commission's list of applications for novel foods has no status.
- **WTO disputes.** Its [terms](https://www.wto.org/english/info_e/copyrights_permissions_e.htm) ask for permission for commercial use, which CC BY would allow to everybody. The sites with the documents and the data close themselves to programs.
- **US antitrust cases.** The Justice Department puts a check for robots in front of its pages. The Federal Trade Commission can be read, and is in the public domain. But only about a tenth of its cases have a status. "Pending" stays for years after a settlement, and "Closed" does not say who was right.
- **FDA approvals of devices** (PMA, De Novo, Breakthrough). Only devices that were approved are published, so nothing is open or refused. The list of studies ordered after an approval asks programs to come at night and wait 30 seconds between pages, and was not used.
- **ENSDF and NuDat** of the US National Nuclear Data Center. Measured values without a verdict. NUBASE, built on the same data, has one.
- **RAM Legacy Stock Assessment Database.** Its stocks are mostly those of NOAA and ICES, as numbers and without a verdict. Its license was not read in full.
- **Splits between US federal courts.** No public list was found.

## Settled entries that get no page

Every source was gone through on 2026-12-25 for entries that it calls settled and that had no page. These stay without one:

| Source | Settled entries | Why not |
| --- | --- | --- |
| Left to Solve, conjectures about number sequences | About 8,000 | Small remarks, most of them settled by a program on that site. The owner left out the open ones for the same reason |
| Left to Solve, questions from MathOverflow | 2,000 "known" | The label is not reliable. MathOverflow shows an accepted answer for 35 of the 2,082. Among the "known" ones are questions about famous open problems |
| Left to Solve, other lists | About 200 | Its copies of the Open Problem Garden and Wikipedia. We read Wikipedia itself, and the other is described under "Open Problem Garden" |
| Palomar Registry | 3,823 proofs | A program checked each proof against its own statement. Nobody compared that with a question that somebody asked, and anyone can register |
| openai/math | 349 families | Claims of one lab, which are no verdict |
| Pleiades | Places with a known site | It does not say which of them were ever lost |
| Crystallography Open Database | Structures that stand | Nobody doubted them |
| Open Problems in Quantum Mechanics, Open Problems Project | 9 and a few | No status, or a story in place of one |
| exoplanet.eu | About 1,750 "confirmed" | Brown dwarfs, bodies without a star, and planets that are on another page under another name |
| FORRT | About 70 repeated papers | No subject known, or a field that these studies do not fit, such as software and philosophy |

## Read, and not used

For quantum information, computing theory and mathematical physics, checked 2026-12-24:

- [Open Quantum Problems](https://oqp.iqoqi.oeaw.ac.at/) (Vienna): closed on 2026-12-14, no license, and lists settled problems as open.
- [sublinear.info](https://sublinear.info): its list of unsolved problems is from 2019 and wrong for at least two.
- The computing part of the [Open Problem Garden](https://www.openproblemgarden.org/): 13 problems among much spam. For the rest see [Open Problem Garden](#open-problem-garden).
- OpenFrontiers: copies of other lists, under mixed licenses.

For phase 9: [issikebrokenyet](https://issikebrokenyet.github.io) states no license and has not been updated for long. For verified software, the [Archive of Formal Proofs](https://www.isa-afp.org) (1,076 entries, 544 in computer science) has no second source beside it: the [Rocq package index](https://github.com/rocq-prover/opam) records no result of a check. Wikidata's query service and article pages disallow automated reading in `robots.txt`. No list of open questions in the history of science was found.

**ClinicalTrials.gov** has the results of trials, and its `robots.txt` forbids automated readers to use its API. **PubMed's** API host (eutils) forbids them everything. By the rule in [Add a source](../runbooks/add-a-source.md) neither gets an adapter. Checked 2026-12-24.

[ReScience C](https://rescience.github.io) publishes repeats of computational papers. Of its 66 articles, 17 have metadata that does not parse and many carry the unfilled template, which names the wrong paper. About 20 are usable, few of them in computer science.

**[72 candidate cancer molecules](https://zenodo.org/records/25833927)** is a preprint by one author, Anton Shuravin, from 2026-12-31. Its [GitHub repository](https://github.com/anton-shuravin/anticancer-molecules-72) holds the files behind it, so the two links are one source. Checked 2027-01-01, from the Zenodo record and the repository's list of files. Left out, for four reasons:

- **Nothing is tested.** The record says that all structures are computed and still need to be made and tested in a laboratory. It is not peer reviewed.
- **It settles no question.** A page could only say that a computer proposed a molecule, or suggest that a treatment works, which our rules for medicine forbid.
- **The license is the author's own** (`LicenseRef-AS-HAM-1.0`), not a standard open one. Its text was not assessed, because the first two reasons already decide.
- **Nothing would update.** It is one release, and later laboratory results would have to be followed by hand.

Look again if independent laboratory results on these molecules are published. Those results would then be the source.

## Additional sources found

None of these is added to MVP scope except where stated.

| Source | What it is | Consequence |
| --- | --- | --- |
| [Andrew Sutherland's verification pages](https://math.mit.edu/~drew/) | Independent re-runs of OpenAI's Lean proofs, covering [BSD](https://math.mit.edu/~drew/openai-bsd/), [abc](https://math.mit.edu/~drew/abc/), [Beal](https://math.mit.edu/~drew/beal/), [exotic 4-sphere](https://math.mit.edu/~drew/exotic4sphere/) and [extended RH](https://math.mit.edu/~drew/erh/) | The strongest replication evidence available. **Included in MVP** as curated evidence records, since it is a handful of pages |
| [Clay Mathematics Institute](https://www.claymath.org/millennium-problems/) | Prize status for the Millennium Problems | **Included in MVP** as curated positions, since there are seven problems |
| [Mathfell](https://mathfell.com) | A ledger of 1,555 AI-related results with `claims.json` | Overlaps with claim tracking. Candidate adapter after MVP |
| [ProofSearch](https://proofsearch.org) | A catalog of all openai/math results with review states | Same |
| [aimath.robertj1.com](https://aimath.robertj1.com) | 833 records of AI maths results | Same |
| Wikidata | A possible hub of external identifiers | **[unverified]** The API could not be reached. Not relied on |

**Effect on positioning.** The remaining gap is narrower than the brief assumes, and still real: one page per *problem*, showing where registries disagree and why, in words a layperson can follow. The spec is scoped to that gap.

## Candidate sources for other fields

Checked on 2026-12-23 by reading each source's documentation, except where stated. No API was called and no data was downloaded, so counts are the source's own. None of these is in the MVP. Section 4.11 of the [spec](SPEC.md#411-beyond-mathematics) uses this table.

| Source | Field | Access | License | How it records status | Not verified |
| --- | --- | --- | --- | --- | --- |
| [Crossref with Retraction Watch](https://crossref.org/documentation/retrieve-metadata/retraction-watch/) | All | REST API by DOI, and a CSV in a git repository, updated every working day | Site text CC BY 4.0 | Retraction, correction, expression of concern, reinstatement | License of the dataset itself, record count |
| [FORRT library of repeat studies](https://forrt.org/replication-hub/flora/) | Psychology and social science, open to others | Dataset on Zenodo (10.5281/zenodo.24461022) | Text CC BY 4.0 | Successful, failed, mixed, and codes for re-runs. [3,134 pairs](https://forrt.org/flora-replication-atlas/) | License on the dataset, update cadence, whether an API exists |
| [SCORE](https://www.cos.io/score) | Social and behavioral science | Data on OSF (10.17605/OSF.IO/DTZX4) | Site text CC BY 4.0 | Reproduced, robust, replicated. About 3,900 claims evaluated | License of the data, overlap with FORRT |
| [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html) | Astronomy | TAP queries, with CSV and JSON output | Use with acknowledgement | Confirmed, candidate, false positive. [Refuted objects are kept](https://exoplanetarchive.ipac.caltech.edu/docs/faq.html) | Request limits, refresh cadence |
| [Particle Data Group](https://pdgapi.lbl.gov/doc/about.html) | Particle physics | REST API, Python package, database file | CC BY 4.0 for the 2026 Review | Measured values and limits | Whether evidence status is a field |
| [Epoch AI benchmarks](https://epoch.ai/benchmarks/use-this-data) | AI capability | CSV archive, Python client | CC BY 4.0 | Its own runs are kept apart from outside runs | Request limits |
| [GenCC](https://thegencc.org/terms.html) | Genetics | Public database | CC0 1.0 | Definitive, strong, moderate, limited, disputed, refuted, from each expert group separately. In December 2021 it held [15,241 verdicts from 12 groups](https://pmc.ncbi.nlm.nih.gov/articles/PMC7613247/), and 246 genes had verdicts that conflict for the same disease and inheritance | Download format, current counts |
| [Cancer biology repeat project](https://www.elifesciences.org/articles/71601) | Biology | Data on OSF (10.17605/osf.io/e5nvr) | None stated on the page | 158 effects from 23 papers, each judged on five criteria. Finished, so it is a one-time import | License of the data |
| [Brazilian Reproducibility Initiative](https://sciety.org/articles/activity/10.7554/elife.111001.1) | Biology | Not found | Not found | 56 labs, 143 repeats of 56 experiments, 90 judged valid. 20% to 44% repeated, depending on the measure | Where the data is. The paper itself could not be opened |
| [Conservation Evidence](https://conservationevidence.com/data/) | Ecology | A download button and RSS. No API found | None stated on the page | 3,690 actions, rated from beneficial to no evidence found | Terms of use. **No adapter until they are known.** Checked since: [not usable](#sources-for-biology-that-we-do-not-read) |
| [Materials Project](https://legacy.materialsproject.org/terms) | Materials, chemistry | API. Scraping is forbidden, and large downloads need an email first | CC BY 4.0, except the [GNoME set](https://docs.materialsproject.org/llms-full.txt), which is non-commercial | A `theoretical` flag: no known experimental structure matches | Whether a key is needed, request limits |
| [NREL solar cell records](https://www.nrel.gov/pv/cell-efficiency.html) | Energy | [Spreadsheet](https://nrel.gov/pv/insights/posts/full-record-of-pv-cell-efficiency-data-now-publicly-available.html) of records since 1976 | Chart may be reused with credit. Data terms not stated | A record must be confirmed by a recognized test lab | Record count, data terms |
| [ClimateX](https://arxiv.org/html/2311.17107v1) | Climate | Dataset on Hugging Face | Says CC BY 4.0, but the IPCC's terms do not allow it. **Not used** | 8,094 IPCC statements, each rated low to very high confidence | |
| ClinicalTrials.gov | Medicine | REST API v2, no key needed. 603,967 studies on 2026-09-22, according to a [third-party guide](https://intuitionlabs.ai/pdfs/clinicaltrials-gov-api-v2-pipeline.pdf) | Not read | Registration and results status, not whether a finding held up | Terms, request limits |
| [OpenAlex](https://help.openalex.org/api/) | All, for subjects | API, free without a key for basic use | CC0 | None. Used for the [subject tree](https://help.openalex.org/data/topics/) | The daily limits |
| [OpenFrontiers](https://arxiv.org/pdf/2610.37739) | 93.4% mathematics, plus quantum information, computer science and others | [Dataset](https://huggingface.co/collections/FlippyDora/openfrontiers) of 12,151 records from 62 collections | Set per collection. Some are CC BY-SA | Open, partially solved, solved, disputed, unassessed | Opened on 2026-12-25. 5,591 are "unassessed", and most come from lists we already read |

### Chemistry, materials, energy and engineering, as built

Read on 2026-12-24 for field phase 6. Counts are [measured].

| Source | Adapter | Access and terms | What it gives |
| --- | --- | --- | --- |
| [Crystallography Open Database](https://www.crystallography.net/cod/) | `cod` | OPTIMADE interface, open to robots at one request in 5 seconds. [CC0](https://www.crystallography.net/cod/) | 151 of 535,261 structures are marked `retracted`, each with its own DOI. Crossref lists a retraction for the paper of every one |
| [A-Lab](https://doi.org/10.1038/s41586-023-06734-w), a robot laboratory | `alab` | One table and one figure, copied once. CC BY 4.0 | 57 predicted compounds: 36 made, 4 unclear, 17 not made. Two of the 17 were made later with human help |
| [Review of the A-Lab results](https://doi.org/10.1103/PRXEnergy.3.011002) | `alab-review` | One table, copied once. CC BY 4.0 | 36 compounds. It disputes 32 of them, 31 of which are still in the A-Lab paper |
| [Arc-melting trials](https://arxiv.org/abs/2611.09671) | `arc-melting` | Two tables, copied once. CC BY 4.0 | 34 predicted compounds. 5 formed as predicted |
| [Synthesis trials](https://arxiv.org/abs/2511.01790) | `synthesizability` | One table, copied once. CC BY 4.0 | 16 predicted compounds. 7 formed as predicted, 2 with another structure |
| [High-entropy carbides](https://doi.org/10.1038/s41467-018-07160-7), 2018 | `high-entropy-carbides` | One table, copied once. CC BY 4.0 | All 56 carbides of five out of eight metals, ranked by calculation. 9 were tried and 6 mixed evenly |
| [High-entropy ceramics](https://doi.org/10.1038/s41586-023-06786-y), 2024 | `high-entropy-ceramics` | One table, copied once. CC BY 4.0 | 64 carbides, carbonitrides and borides. 44 uniform, 16 not, 4 with mixed reports. The authors tried 17, and the rest is from older papers |
| [High-entropy borides](https://arxiv.org/abs/2606.30540), 2026 | `high-entropy-borides` | One table, copied once. CC BY 4.0 | All 126 borides of five out of nine metals, ranked by calculation. 3 were tried, and 1 was known |
| [Corundum high-entropy oxides](https://arxiv.org/abs/2608.20596), 2026 | `high-entropy-oxides` | One table, copied once. CC BY 4.0 | 16 tried, 3 uniform, 1 with its metals in order |
| [Superconductors designed by an AI model](https://arxiv.org/abs/2509.25186), 2025 | `predicted-superconductors` | One table, copied once. CC BY 4.0 | 18 tried. 9 superconduct, and in general none had the predicted structure |

The papers about high-entropy materials share pages: a compound is known by its kind and its metals. 33 compounds are in two of them, and no two contradict each other. A compound that a paper only ranked is `candidate`, never open, because the paper does not say that nobody has made it. Added 2026-12-25.

These papers are finished, so their tables are files in this repository and nobody has to keep them up. Figure 2 of the A-Lab paper shows one label twice (MgTi2NiO6) and leaves out KNaTi2(PO5)2, which the supplement lists. Both bars mean "made", so the result is the same.

**Looked at and not used:**

- **[Best research-cell efficiencies](https://www.nlr.gov/pv/cell-efficiency)**, National Laboratory of the Rockies (formerly NREL). An Excel file, open to robots, with 567 measurements of 28 types of solar cell since 1976. [Its terms](https://www.nlr.gov/disclaimer) allow copies that carry the whole notice, and ask users to indemnify the laboratory. The owner decided on 2026-12-26 not to use it. `solar-cells` uses two published tables under CC BY.
- **[Materials Project](https://next-gen.materialsproject.org/)** has a flag, `theoretical`, for structures that match no known experiment. Its API needs a key from a personal account, and the same data is [free to download without one](https://registry.opendata.aws/materials-project/). Read on 2026-12-25 (release of 2026-09-28): of 163,211 entries that we may use, 6,614 stable ones have the flag and no sign of an experiment under any entry with their formula. Many were made long ago all the same, such as yttrium bromide (YBr3), which is sold as a chemical. So the flag means "we know of no experiment", and a page that calls the compound unmade would often be wrong. A further 3,288 stable entries have the flag beside a number from a database of experiments. GNoME's predictions in it are CC BY-NC.
- **[GNoME](https://doi.org/10.1038/s41586-023-06735-9)**, Google DeepMind's predicted crystals: CC BY-NC.
- **[C2DB](https://c2db.fysik.dtu.dk) and [OQMD](https://oqmd.org)**, two databases of predicted materials: their robots.txt refuses readers it does not name.
- **[X2DB](https://arxiv.org/abs/2603.05083)**, 370 atom-thin materials that were made: no license for its data was found.
- **MAX phases** ([383 predicted, 46 made](https://doi.org/10.1039/d2nr02414d)): the lists are in files that the publisher's site does not give to automated readers.
- **[Ternary nitrides](https://arxiv.org/abs/1809.09202)**: arXiv's own license, which does not allow copies.
- **[Ultrafast synthesis of oxides](https://arxiv.org/abs/2506.18542)** and **[robot synthesis of 35 oxides](https://arxiv.org/abs/2304.00743)**: CC BY-NC-ND.
- **[NASICON](https://doi.org/10.1038/s41467-021-26006-3)**, six predicted and five made: CC BY, but the text names only some of the six.
- **[ProblemHive](https://problemhive.org)**: questions written by AI agents, not by a source we could name.
- **[Repeat syntheses of 130 metal-organic frameworks](https://doi.org/10.1021/acs.jpcc.5c08003).** The article is CC BY, but the list that pairs each repeat with an original is [CC BY-NC](https://acs.figshare.com/articles/journal_contribution/Examination_of_Replicate_Syntheses_of_Metal_Organic_Frameworks_as_a_Window_into_Reproducibility_in_Materials_Chemistry/31061987).
- **[FORRT](https://forrt.org/replication-hub/flora/)** has 13 papers whose first subject is engineering, energy or materials. Most are about walking, running or health.
- **Records for whole solar modules** are published as a picture only.

### Similar projects outside mathematics

| Project | What it is | Consequence |
| --- | --- | --- |
| [Scientific Challenge Atlas](https://micde.umich.edu/?p=50569), University of Michigan | A public registry of scientific problems that machines could attempt. Four theoretical physics entries at the check | Nearest in purpose. Possible partner. No API or license found |
| [Open Quantum Problems](https://oqp.iqoqi.oeaw.ac.at/) | A long-running list of problems in quantum information | Closed to updates since 2026-12-14. Not used |
| [Nanopublications](https://knowledgepixels.com/nanopub-ecosystem-paper/) | A network of small, signed, permanent statements with provenance. 79,672 stored on 2026-05-04 | Study its format before designing the federation feed. It has not been tested against hostile users |

**What this changes.** Outside mathematics there are few lists of open problems, but there are good records of findings that were repeated, refuted or retracted. No registry of repeat attempts was found for chemistry, earth science or condensed matter physics. The search was brief, so one may exist. For cryptography a second search found lists of attacks, described above.

## How well records match across sources

All figures [measured] on 2026-12-23 from the repository snapshots above.

| Pair | Signal | Result |
| --- | --- | --- |
| Left to Solve to Formal Conjectures | Exact declaration name | 3,907 of 3,925 repository catalog entries (99.5%) |
| Left to Solve open vs Formal Conjectures | Status | 1,941 open matches. **165 are solved upstream. 0 the other way** |
| Erdős YAML to Formal Conjectures | Number to `erdos_N` | 819 agree. 77 open in YAML but solved in Formal Conjectures, 5 the reverse (81, 96, 212, 321, 623). 203 files have no single main theorem |
| openai/math to Formal Conjectures | Exact theorem name | 2 of 637 |
| Formal Conjectures to Palomar | Proof link | 568 distinct Palomar IDs |

**Superseded on 2026-12-24.** On the live site only 10 to 16 entries are out of date, because it applies its own changes on top of the repository. In the other direction, about 140 entries are settled there and open in Formal Conjectures. See [the disagreement check](disagreement-check.md).

Limits: the 165 figure compares the two repositories, and Left to Solve's live site applies overrides on top, so some of these are already corrected there. The 77 figure includes problems where the formal main theorem covers only part of the question.

### Famous questions that had no page, from the review of 2026-12-27

Checked 2026-12-27. A sixth outside review tried 100 famous questions and found no page for 21. Each has one now, by a source that is read already and mostly from a paper under CC BY, copied once. The answers and links of the review were leads only. The Hodge conjecture had no page of its own either, because nothing but the Clay Institute's page lists it by name, so `clay` opens one.

| Adapter | What it gained |
| --- | --- |
| `settled-debates` | The Monty Hall problem, BICEP2, LK-99, perpetual motion, the common ancestor of humans and chimpanzees, the 10 percent of the brain, MMR and autism, the injection against HIV twice a year, malaria vaccines, gene editing for one baby |
| `health-reviews` | Ivermectin against COVID-19, how COVID-19 began, social media and depression in teenagers |
| `physical-reviews` | Life on K2-18 b, arsenic in the DNA of GFAJ-1, where Earth's water came from |
| `society-reviews` | The minimum wage and jobs, the death penalty and murder |
| `culture-answers` | How language began, why the Western Roman Empire fell |
| `solved-games` | Chess and Go, which its list names under "Partially solved games" |

**Looked at and not used:**

- **Pages of the World Health Organization.** Their license (CC BY-NC-SA 3.0 IGO) forbids commercial reuse. Its Bulletin is under CC BY 3.0 IGO, and gives the finding of its advisory group on the origin of COVID-19.
- **Cochrane on ivermectin and on MMR.** Neither review is under CC BY. The guideline that is used for ivermectin grades its evidence as moderate, so its page says "considered unlikely" and not "tested and not found".
- **A meta-analysis of ivermectin and mebendazole ([2025](https://doi.org/10.3390/antibiotics14050459)).** It calls both promising, although its pooled trials show no clear benefit.
- **The National Academies on the death penalty.** All rights reserved. A paper under CC BY quotes its conclusion.
- **NBER papers on the minimum wage.** All rights reserved. The review that is used covers the meta-analyses up to 2022.
- **Single trials**, such as those of lenacapavir and of the R21 vaccine. Reviews that report them are used instead.
- **The growth rate of unit distances**, on [a list of constants](https://teorth.github.io/optimizationproblems/constants/84a.html) that nothing here reads yet. It could be a source of its own.

### The 99 fields that Left to Solve lets people vote for

On 2026-12-29 each of the 99 fields on [its vote page](https://lefttosolve.com/vote) was compared with this site. Every field has a subject here that meets the coverage rule, so no field was missing. For more than half of them, the example question on that page had no close match here. 65 papers under CC BY now fill many of those gaps, at no AI cost. The example questions were used to find topics only: no wording of theirs is copied.

| Where they went | Papers |
| --- | --- |
| `society-questions` | 13, on contracts, taxes, privacy law, patents, auctions, bubbles, voting, AI and jobs, dyslexia and color |
| `earth-questions` | 13, on climate sensitivity, earthquakes, volcanoes, wildfires, groundwater, ore, soil carbon, plastics and forecasts |
| `humanities-questions` | 9, on the Bronze Age, Stonehenge, harmony, fading paints, grammar and endangered languages |
| `culture-answers` | 7, on Stonehenge, Herculaneum, harmony, violins, word order, the way out of Africa and voting maps |
| `medicine-questions`, `engineering-questions`, `biology-questions`, `astronomy-questions` | 6, 5, 4 and 3 |
| The four sources of reviews for society, engineering, the Earth and the environment | 5, on roads, rogue waves, forest fires and health records |

The license of each paper was checked at Crossref, DataCite, Europe PMC or the journal.

**Looked at and not used:**

- **A review of presumed consent for organ donation ([2009](https://doi.org/10.3310/hta13260)).** Under the Non-Commercial Government Licence, although OpenAlex says CC BY.
- **A review of combined antibiotics ([2014](https://doi.org/10.3109/03009734.2014.899279)).** CC BY-NC-ND.
- **Papers on chip placement ([2026](https://arxiv.org/abs/2610.20224)) and grid-forming inverters ([2026](https://arxiv.org/abs/2610.08948)).** The first gives arXiv the right to share it and nobody else, the second is CC BY-NC-SA.
- **Papers on auctions of several items, boron in superalloys, magnets of tiny grains and power grid stability.** No CC BY license could be confirmed at the publisher.
- **The proofs that solving a Rubik's Cube in the fewest moves is hard, and on how many clues a sudoku needs.** They report their own result, and no source here takes a proof from its own authors alone.

**What is still thin.** Of the 99 example questions, 56 have a page here on the same or nearly the same question, 28 have one on a related question, and 15 have none: chip wiring, wing shape, magnets without rare earths, stiff and light materials, scans from few X-ray views, exchanges between donors, the limit of the 100 meters, spacecraft routes, sharpening telescope images, predicting choices, harvests seen from space, lost towns in texts, dating one site by several methods, floor plans for daylight and large sudokus. Many of them ask for a method or a design, not for a fact. Searches at OpenAlex and Europe PMC found no paper under CC BY that calls them open and that we could use.

## Seed cases

Positions as of 2026-12-23.

| Problem | Position A | Position B | What kind of disagreement |
| --- | --- | --- | --- |
| **BSD, rank part over ℚ** | "Open" in [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Millennium/BSD.lean) and [Left to Solve](https://lefttosolve.com/p/WeierstrassCurve.Affine.Rat.weakBSD) | Proof [claimed by OpenAI on Dec 19](https://github.com/openai/math/blob/main/history.md), with Lean, and [re-checked at MIT](https://math.mit.edu/~drew/openai-bsd/) | Evidence ahead of the registries |
| **BSD, full formula over ℚ** | "Open" in both | OpenAI says the leading coefficient is left ["undetermined in general"](https://github.com/openai/math/blob/main/history.md) | **None. "Open" is right** |
| **Riemann hypothesis** | Solved in Formal Conjectures and Left to Solve, [certified by the Lean project](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) | [Clay](https://www.claymath.org/millennium-problems/) lists it as active, prize undecided | Prize process lag |
| **abc** | "Open" in Formal Conjectures | OpenAI Lean proof of Dec 12, [re-checked](https://math.mit.edu/~drew/abc/). Left to Solve records an earlier claim with no public proof | Evidence ahead, plus two separate claims |
| **Beal** | "Open" in Formal Conjectures and Left to Solve | OpenAI Lean proof of Dec 14, [re-checked](https://math.mit.edu/~drew/beal/), and in Palomar | Evidence ahead |
| **Navier-Stokes** | Formal Conjectures: forced breakdown solved, unforced open | Left to Solve attaches the forced claim to the unforced statements. A [preprint disputes](https://www.kcl.ac.uk/news/openais-navier-stokes-proof-called-into-question) that the Lean matches the paper | Variant mismatch, plus a disputed claim |
| **Jacobian** | False in general, two variables still open, in Formal Conjectures | Left to Solve says the same | **None. Sources agree** once the variants are separated |
| **Smooth 4D Poincaré** | Disproved in Formal Conjectures, with [two independent Lean proofs](https://math.mit.edu/~drew/exotic4sphere/) | "Open" in Left to Solve, in two records | Stale copy, plus a duplicate |

Two corrections to the brief follow. "Weak/strong BSD" is not one stale case: only the rank part is stale, and showing the full formula as solved would be our error. The Jacobian conjecture tests variant handling and is not a disagreement.

### Seed cases, as built

Checked by `seed-cases.test.ts` on entries saved on 2026-12-24. Five cases match the table above. Two differ:

- **Navier-Stokes has no variant mismatch.** On 2026-11-20 Levent Alpöge and Tristan Buckmaster [claimed breakdown without an outside force](https://github.com/tristanbuckmaster/navier-stokes), which this audit missed. Left to Solve's "claimed" on the unforced statements is therefore right for a reason of its own. The forced claim is still shown as disputed, by a [preprint](https://arxiv.org/abs/2610.08144).
- **The smooth Poincaré conjecture has one more disagreement.** Left to Solve's second entry, from the Open Problem Garden, is not a copy of Formal Conjectures. It is attached by hand, and counts as a source that still says "open".

abc and the Riemann hypothesis have more claims than the table names. That changes no result.

## What was tried and could not be verified

| Question | Tried | Outcome |
| --- | --- | --- |
| Why erdosproblems.com dropped statuses | Its forum thread | Automated access refused. Relied on the repository README |
| Wikidata as an identifier hub | API request | Failed. Not used |
| A named human expert who has read the BSD paper | Web search, Clay's update, press coverage | None found. The page says so |
| OEIS request limits | Site documentation | None found |
| Whether commits to a non-default branch keep GitHub schedules alive | GitHub documentation | Not stated. The design avoids depending on it |

### What "not found" may mean, from the fifth review of 2026-12-27

A fifth outside review found pages that said "Tested and not found" where the source only had no clear answer. All 600 or so results of that kind were read again, and each went by what its source says. The rule is in SPEC 4.11.

- **Left as not found:** VISTA enhancers, solid reactions, CrimeSolutions, medical reversals and grammar universals. There the source tested the thing itself and got a no.
- **Links to the record:** LiverTox links to the chapter of a drug, found with the public E-utilities of the NCBI. About a fifth of the drugs share a chapter with their class, and link to the book. The tsunami database, KnotInfo and the English catchments link to the page of the entry.
- **No page to link to:** the UK Hydrographic Office's wrecks, DILIrank and the Fermi catalog have one file or announcement for everything. The number of an entry is on our page where there is one.
