# What's Settled: build specification

**Version 1.2, 2026-12-23. Status: approved by the owner on 2026-12-23.**

This document is what a builder executes against. The [design overview](mockups/index.html) is what the owner reviews. If they differ, fix this file to match the approved overview. It covers the product, data model, architecture, stack, interface, governance and build plan. Companion files:

- [Data source audit](data-source-audit.md): what each source provides, checked on 2026-12-23
- [Decisions](decisions/README.md): thirteen short records explaining the main choices
- [Design overview and mockups](mockups/index.html): open the file in a browser. This is the version to review. It is also published as a Claude artifact

"Must" marks a requirement. Numbers marked *estimate* are judgments and not measurements.

## Contents

1. [Product and MVP scope](#1-product-and-mvp-scope)
2. [Data sources](#2-data-sources)
3. [Domain model](#3-domain-model)
4. [Architecture](#4-architecture)
5. [Technical stack](#5-technical-stack)
6. [Interface](#6-interface)
7. [Trust, governance and legal](#7-trust-governance-and-legal)
8. [Build plan](#8-build-plan)

## 1. Product and MVP scope

### 1.1 The problem

AI systems now produce mathematical claims faster than people can review them. OpenAI's repository alone holds [756 manuscripts](https://github.com/openai/math). Registries record these claims in different ways, on different days, and sometimes copy each other. A reader who asks "is this settled?" gets different answers depending on where they look, and no explanation of why.

What's Settled gives each problem one page that says, in plain words, what is asked, what has been claimed, how far each claim has been checked, what is still open, and where sources disagree. Every fact links to its origin.

**One line for the home page:** "What has been proved, what has only been claimed, and who checked."

### 1.2 What is different about it

Claim trackers exist: Crescent, Mathfell and ProofSearch ([audit](data-source-audit.md#additional-sources-found)). They are organized by claim. None of them, as far as the audit found, does these three things:

1. Organizes by **problem**, with each part of the problem tracked separately
2. Shows **where registries disagree** and names the reason
3. Explains each problem to a **layperson**

The MVP is limited to those three. Anything that repeats a claim tracker is cut.

### 1.3 Users and journeys

| User | Arrives with | Journey | Done when |
| --- | --- | --- | --- |
| **Layperson** | A headline such as "AI solves BSD" | Search or link, problem page, reads "Claimed and checked" and "Still open" | They can say in one sentence what was proved and what was not |
| **Researcher** | A problem they work on | Search by name or Lean name, opens expert detail, reads the statement, evidence and what has not been shown | They have the exact statement, the proof link and who checked it |
| **Agent or framework developer** | A Lean name or Erdős number | `GET /api/v1/status?ref=...` before starting work | They know whether it was solved, claimed or attempted, and how sure to be |
| **Funder or journalist** | A claim to check | Problem page, timeline, disagreement note, copies the citation | They can quote a dated, sourced status |

### 1.4 Scope

| Candidate | Verdict | Reasoning |
| --- | --- | --- |
| Scheduled, idempotent ingestion with raw snapshots | **In** | Everything depends on it |
| Identity resolution with a review queue | **In**, queue capped at 25 | An uncapped queue becomes the owner's second job |
| Cross-registry disagreement index | **In** | The headline feature. 258 statements at the first run, of which 26 were [checked by hand](disagreement-check.md) |
| Problem pages with status, provenance and timeline | **In** | The core surface |
| Plain-language explanations for about 200 problems | **In**, in two steps | 25 at launch, the rest over the following month. Quality before count |
| Search and browse without an account | **In** | |
| Public JSON API: status lookup and disagreements | **In** | Cheap, and the start of the agent check |
| Methodology page and error reporting | **In** | Needed for trust from day one |
| Bulk data download | **In** | Costs nothing with this design |
| Free-text search in the API | **Deferred** | Needs a database. Download the index meanwhile |
| Page per Left to Solve record | **In part**, since 2026-12-24 | Problems that arXiv papers pose, and well-regarded MathOverflow questions, about 4,800 of its 63,800 records. See "Problems that Left to Solve lists" in section 2. The rest, such as small conjectures about number sequences, are thin and would bury the known problems |
| Mathfell, ProofSearch and other trackers as sources | **Deferred** | Add when one of them has evidence the current sources lack |
| Adapter kit: manifests, contract tests, shadow runs, drift detection | **In** | The product depends on adding sources cheaply. See 4.2 |
| Agent-drafted repairs and source discovery | **Deferred** to platform step A | Needs real failures to learn from |
| Fields other than mathematics | **Out** at launch, planned next | 4.11 has the order and the entry gate |
| Accounts for volunteers whose AI agents do small jobs | **In**, since 2026-12-29 | Apart from the site, which readers still use without an account. See [ADR 0018](decisions/0018-volunteer-accounts.md) |
| Other submissions, peer review, reputation, comments, notifications, payments | **Out** | As the brief says. Section 4.7 keeps the door open |

**Which problems get a page.** A problem is created when it has a research-level declaration in Formal Conjectures, an Erdős number, or a curated entry. That gives about 2,500 pages at launch (2,383 Formal Conjectures files with a research statement, plus 112 Erdős problems with no file). The design allows for 5,000.

**Tradeoff accepted:** lab claims that match no known problem have no page. They are counted and listed on the source's page.

### 1.5 Success and kill criteria

Measured 90 days after launch.

| Signal | Continue | Expand | Park |
| --- | --- | --- | --- |
| A source corrects entries because of our report | 1 source | 2 or more | None, after two reports |
| External citations (papers, articles, registry or tool documentation) | 3 | 10 | 0 |
| Agent or tool integrations calling the API weekly | 1 | 5 | 0 |
| Visitors per month | 1,000 | 10,000 | Under 200 |
| Wrong status shown and reported by a reader | Under 3 | 0 to 1 | 5 or more |
| Owner time per month | Under 4 hours | Under 4 hours | Over 8 hours, two months running |

**Rule:** continue if at least two of the first four rows reach "Continue" and neither of the last two is at "Park". Expand if three of the first four reach "Expand". Otherwise park: stop explanations, leave ingestion running, put a notice on the site, and keep the data downloadable.

**Early stop before launch.** At the end of milestone 3, if the disagreement index has fewer than 25 entries that survive a manual check, the main premise is wrong. Stop and rethink. **Done on 2026-12-24: 26 survived, so the plan goes on.** See [the check](disagreement-check.md).

### 1.6 Roadmap after the MVP

The goal is every scientific field, plus a few areas next to science. Mathematics launches alone. Fields then arrive in phases, described in 4.11.

Two tracks run side by side.

**Fields.** Ten phases, 0 to 9, listed in 4.11. Phase 1 starts when the MVP has been live for 30 days with no unresolved wrong status. Each later phase starts when the one before has been live for 60 days, the owner's time is under 4 hours a month, and the next field passes the entry gate in 4.11.

**Platform.** Each step has its own trigger:

| Step | Adds | Starts when |
| --- | --- | --- |
| A. More evidence | Agent-drafted adapter repairs, source discovery, Mathfell and ProofSearch adapters, API text search | With field phase 1 |
| B. Submissions and priority | Signed submissions, timestamps, moderation | 20 or more unsolicited submissions arrive by issue form in one quarter |
| C. Agent and human review | Review requests, adjudication, reputation | Step B is live, and 5 named reviewers have agreed to take part |
| D. Federation | Registries publish signed assertion feeds that we index | 2 registries ask to publish to us, or adopt our identifiers |

The "Park" rule in 1.5 stops both tracks.

Verification tiers, recorded on each field from day one: `formal` (proof can be machine-checked), `computational` (result can be re-run), `empirical` (result can be replicated), `interpretive` (contested by nature). A tier decides which dimensions apply and which headline rules run.

## 2. Data sources

The [audit](data-source-audit.md) has the full facts. This table is the build contract.

| Source ID | Adapter input | Cadence | Creates | Lineage |
| --- | --- | --- | --- | --- |
| `formal-conjectures` | Git at HEAD, `.lean` files and index JSON | Every run | Problems, statements, positions, evidence links | Root |
| `erdos-db` | Git, `data/problems.yaml` | Every run | Problems, positions, prizes, OEIS references | Root |
| `left-to-solve` | `/api/problems` full sweep, detail for changed rows | Once a day | Source records, positions | Copies `formal-conjectures` at `upstreamCommit` |
| `palomar` | `/api/v1/results`, then entries | Once a day, full walk of about 165 pages | Claims, evidence, assertions | Root |
| `openai-math` | Blobless git clone, five kinds of file | Every run | Claims, evidence, withdrawals | Root, and is a claimant |
| `crescent` | `claim-index.json` with ETag | Every run | Claims, assertions | Root |
| `clay` | The Millennium Prize page | Once a day | Positions, prizes, and a page for the Hodge conjecture | Root, and is a prize body |
| `sutherland` | Pages linked from the news on Andrew Sutherland's home page | Once a day, about 14 pages | Independent checks | Root |
| `curated` | Files in `curation/evidence/` of the code repository | On change | Claims, evidence and independent checks | Root |
| `arxiv` | OAI-PMH, titles and abstracts of new mathematics papers | Every run | Leads only: papers that name a listed problem, see 4.12 | Root |
| Nine websites | RSS feeds and sitemaps of AI labs and mathematics blogs | Every run | Leads only: posts that name a listed problem, see 4.12 | Root |
| `flora` | FORRT's library of repeat studies, a CSV on Zenodo | Once a week | Findings, claims, repeats as evidence and assertions | Root |
| `fred` | FORRT's older FReD table, a CSV on Zenodo | Once a week | Sentences that say what a paper tested | Same group as `flora` |
| `openalex` | Works by ID, 100 a request, for the papers above | Once a week | Subjects of papers | Root |
| `crossref` | Works by DOI, 40 a request, for the papers above and those given as evidence | Once a week | Retractions, warnings and corrections | Root |
| `reprodb` | ReproDB's list of papers with their badges, two JSON files | Once a day | Papers in computer science, and the check by a conference committee | Root |
| `epoch` | Epoch AI's own test runs, one CSV | Once a day | Outside runs, compared with what was reported | Root, and is a checker |
| `hugging-face` | The leaderboard of one test, one JSON response | Once a day | Scores that makers of open models reported | Root, and is a claimant |
| `llm-stats` | Git, scores of companies' models until October 2025 | Once a month | Scores that companies reported | Root |
| `crypto-status` | Git, one JSON file | Once a day | What eight security agencies say about encryption methods in use | Root |
| `pqc-zoo` | Git, one YAML file for each scheme | Once a day | Attacks on new signature and key exchange schemes | Root |
| `ngcc-dev` | Two pages of ngcc.dev | Once a day | Findings about the same schemes, by another team | Root |
| `periodo` | PeriodO's dataset, one JSON file | Once a week | Dates that scholars give for a historical period | Root, and passes on what others wrote |
| `chronontology` | The API of the German Archaeological Institute | Once a month | The same, from a handful of handbooks | Root |
| `thousand-theorems` | Git, one short file for each theorem | Once a day | Pages for proved theorems, positions | Root |
| `solved-conjectures` | Wikipedia's list of conjectures, one page | Once a week | Pages for conjectures that were proved or disproved, positions | Root |
| `solved-physics` | Wikipedia's list of unsolved problems in physics, the section on solved ones | Once a week | Pages for puzzles of physics and astronomy that were solved, positions | Root |
| `discarded-theories` | Wikipedia's list of superseded theories, one page | Once a week | Pages for theories that science gave up, in eight subjects, positions | Root |
| `deciphered-scripts` | Wikipedia's article on decipherment, one table | Once a week | Pages for ancient scripts that can be read again, positions | Root |
| `solved-games` | Wikipedia's article on solved games, three sections | Once a week | Pages for games whose best play is known, and for chess and Go, where it is not, positions | Root |
| `glottolog` | Git, one table of Glottolog | Once a week | Pages for language families, languages without a known relative and languages too little known to classify, positions | Root |
| `proposed-language-families` | Wikipedia's list of proposed language families, one page | Once a week | Pages for larger families that somebody proposed, positions | Root |
| `grammar-universals` | The results of one study, Verkerk et al. (2025), in this repository | Copied once | Pages for proposed rules of grammar that were tested, positions | Root |
| `historical-ciphers` | The search page of DECODE, three requests | Once a month | Pages for historical documents in secret writing, read and unread, positions | Root |
| `historical-problems` | One page of a repository on GitHub | Once a week | Pages for unnamed diaries, logbooks, letters and unread ciphers, positions | Root |
| `history-lists` | Wikipedia's lists of missing ships and treasures, and four of its categories | Once a week | Pages for lost things, disputed authorship and doubtful finds, positions | Root |
| `culture-lists` | 20 of Wikipedia's categories, on philosophy, religion, music, books and art | Once a week | Pages for problems of philosophy, religious hoaxes, and doubtful, forged and lost works, positions | Root |
| `lost-films` | Wikipedia's lists of lost films, four of them on silent ones, and its list of rediscovered films | Once a week | Pages for films that were lost, found again or not, positions | Root |
| `anonymous-masters` | Wikipedia's list of anonymous masters, one page | Once a week | Pages for artists whose names are not known, positions | Root |
| `phantom-islands` | Wikipedia's list of phantom islands, one page | Once a week | Pages for reported islands that are not there, positions | Root |
| `humanities-questions` | The open questions of 142 papers, in this repository | Copied once | Pages for open questions of philosophy, religion, literature, music, art, museums, dates, accounting, development and geography, positions | Root |
| `culture-answers` | What 100 papers found or proved, in this repository | Copied once | Pages for Roman roads, wrecks, scripts, manuscripts, films, historical events, museums, conservation, ethics and philosophy, positions | Root |
| `society-questions` | The open questions of 164 papers, in this repository | Copied once | Pages for open questions on learning, work, families, business, media, politics, migration and cities, positions | Root |
| `chemistry-questions` | Open questions from 258 papers on chemistry and materials, in this repository | Copied once | Pages for open questions of chemistry, chemical engineering and materials, positions | Root |
| `chemistry-lists` | Wikipedia's lists of misidentified elements and of molecules in space, two pages | Once a week | Pages for elements that were none and for molecules that may be in space, positions | Root |
| `roman-roads` | The names and certainty of roads in Itiner-e (2025), in this repository | Copied once | Pages for Roman roads whose course is not known, or is certain, positions | Root |
| `research-methods` | The results of three reviews of experiments, in this repository | Copied once | Pages for ways of doing research that were tested, such as how papers are reviewed, positions | Root |
| `policy-reviews` | The conclusions of 105 reviews of studies, in this repository | Copied once | Pages for what works on energy, nature, farming, schools, safety, crime, homelessness and poverty, positions | Root |
| `society-reviews` | The conclusions of 337 reviews of studies, in this repository | Copied once | Pages for what studies show on work, money, homes, cities, migration, media, politics and cooperation, positions | Root |
| `community-guide` | The findings of the US Community Preventive Services Task Force, in this repository | Copied once | Pages for what improves the health of a community, positions | Root |
| `wwc-guides` | The practice guides of the US What Works Clearinghouse, about 30 requests | Once a month | Pages for advice to teachers and schools, positions | Root |
| `wwc-programs` | The program ratings of the US What Works Clearinghouse, in this repository | Copied once | Pages for what a school program improves, positions | Root |
| `crime-solutions` | The ratings of CrimeSolutions, in this repository | Copied once | Pages for what works against crime, positions | Root |
| `conservation-actions` | The ratings of [What Works in Conservation 2021](https://doi.org/10.11647/OBP.0267), in this repository | Copied once | Pages for what helps wildlife, positions | Root |
| `job-programs` | The ratings of the US Pathways to Work Evidence Clearinghouse, in this repository | Copied once | Pages for what helps people find work and earn more, positions | Root |
| `family-programs` | The ratings of the US Title IV-E Prevention Services Clearinghouse, in this repository | Copied once | Pages for what helps families keep their children safe at home, positions | Root |
| `youth-violence` | One page of the Youth Endowment Fund | Once a month | Pages for what keeps young people from violence, positions | Root |
| `bible-places` | One file of OpenBible.info on GitHub | Once a month | Pages for places in the Bible that are not plain to find, positions | Root |
| `museum-paintings` | The open data of the Met and the National Gallery of Art, in this repository | Copied once | Pages for works of art whose maker is in doubt or has changed, positions | Root |
| `replication-reports` | The reports of the Institute for Replication, in this repository | Copied once | Findings, repeats as evidence and assertions | Root |
| `uspstf` | The pages of the US Preventive Services Task Force, about 115 requests | Once a month | Pages for preventive care, by group of people, positions | Root |
| `health-reviews` | The conclusions of 249 reviews and guidelines, in this repository | Copied once | Pages for what works in health, positions | Root |
| `va-dod-guidelines` | 727 recommendations of 28 treatment guidelines of the US Departments of Veterans Affairs and Defense, in this repository | Copied once | Pages for whether a treatment helps, positions | Root |
| `livertox` | 1,070 drugs and herbs of LiverTox, in this repository | Copied once | Pages for whether a drug harms the liver, positions | Root |
| `cpic` | The pairs of a gene and a drug of the Clinical Pharmacogenetics Implementation Consortium, one request | Once a week | Pages for whether a gene matters for how a drug works, positions | Root |
| `fda-dilirank` | 958 drugs of the FDA's DILIrank, in this repository | Copied once | Positions on the pages of `livertox` | Root |
| `life-reviews` | The conclusions of 139 reviews of studies, in this repository | Copied once | Pages for animals, plants, insects and what helps nature recover, positions | Root |
| `body-reviews` | The conclusions of 25 reviews of studies, in this repository | Copied once | Pages for how the body and the brain are built, grow, work and age, positions | Root |
| `esa-delistings` | The US Fish and Wildlife Service's list of species taken off the endangered list | Once a month | Pages for species that recovered or died out, positions | Root |
| `esa-reviews` | Two reports of the US Fish and Wildlife Service: petitions, and the status of species today | Once a week | Pages for whether a species needs protection, positions | Root |
| `activity-guidelines`, `dietary-guidelines` | The conclusions of the expert panels behind the US guidelines on exercise (2018) and diet (2025), in this repository | Copied once | Pages for what exercise and food do, positions | Root |
| `ipbes` | The rated statements of the global assessment of nature (2019), in this repository | Copied once | Pages for the state of nature, positions | Root |
| `epa-lead` | The verdicts of the EPA's assessment of lead (2024), in this repository | Copied once | Pages for what lead does, positions | Root |
| `epa-iris`, `ntp-carcinogens` | The cancer ratings of two US agencies, in this repository | Copied once | Pages for chemicals that may cause cancer, shared by both, positions | Root |
| `eu-health-claims` | The EU register of health claims, one file | Once a month | Pages for what a food is said to do, positions | Root |
| `ema-decisions` | The European Medicines Agency's list of medicines, one file | Once a week | Pages for drugs approved early or turned down in Europe, positions | Root |
| `clingen-variants` | ClinGen's Evidence Repository, one file | Once a month | Pages for changes in a gene that may cause a disease, positions | Root |
| `medlineplus` | MedlinePlus, CDC and NIH pages, one JSON file in our own repository | Copied once | Pages that ask whether a common disease can be cured, with the answers to four or five questions, positions | Root |
| `orphanet` | Five files of Orphadata and Mondo, the medicines of the EMA, and openFDA | Once a month | Pages that ask whether a rare genetic disease has an approved medicine, positions | Root |
| `bird-lists` | The comparison of four world lists of birds by the IOC (version 15.2), in this repository | Copied once | Pages for birds, with one position for each list | Root |
| `grambank` | Git, `cldf/*.csv`, by its default branch | Once a week | Pages for questions of grammar, with the answers of 2,400 languages listed on them, positions | Root |
| `mathlib-topics` | Git, the files of Mathlib, at one commit | Copied once | Pages for topics of mathematics, with the checked results of each file listed on them, positions | Root |
| `physlib-topics` | Git, the files of Physlib on ten parts of physics, at one commit | Copied once | Pages for topics of physics, with the checked results of each file listed on them, positions | Root |
| `recall-investigations` | 1,416 closed investigations of the US road safety agency, in this repository | Copied once | Pages for parts of a vehicle, with the investigations that led to a recall listed on them, positions | Root |
| `safer-chemicals` | 984 cleaning ingredients that the US environment agency judged, in this repository | Copied once | Pages for uses of an ingredient, with how each was judged | Root |
| `england-waters` | The 2025 grades of 4,919 waters in England, in this repository | Copied once | Pages for river catchments, with the grade of each water listed on them, positions | Root |
| `us-waters` | The US Environmental Protection Agency's findings on polluted waters, counted by state, in this repository | Copied once | Pages for whether the polluted waters of a state recover, positions | Root |
| `band-gaps` | The measured band gaps of 1,467 compounds, in this repository | Copied once | Pages for kinds of compounds, with each measurement listed on them, positions | Root |
| `marine-families` | The World Register of Marine Species, from GBIF's interface, about 300 requests | Once a month | Pages for families of marine species, with a count of the species and the names in doubt, positions | Root |
| `marine-species` | Four groups of the World Register of Marine Species, in this repository | Copied once | Pages for sharks, rays, squids and octopuses, positions | Root |
| `marine-names` | Names of the World Register of Marine Species, from GBIF, compared with ITIS, in this repository | Copied once | Pages for marine species that a list doubts or that the two do not agree on, with one position for each list | Root |
| `civic` | CIViC's nightly file of assertions | Once a week | Pages for changes in a gene and what they mean for a cancer, positions | Root |
| `rtaloop` | One page of the RTA List of Open Problems | Once a week | Pages for problems in rewriting, positions | Root |
| `tlca` | One page of the TLCA List of Open Problems | Once a week | Pages for problems in lambda calculus, positions | Root |
| `computing-questions` | Wikipedia's list of unsolved problems in computer science, and its category of the same name | Once a week | Pages for open problems of computer science, positions | Root |
| `open-problem-garden` | 58 questions of the Open Problem Garden, each checked against the newest paper about it, in this repository | Copied once | Pages for questions of mathematics, positions, claims | Root |
| `workshop-problems` | 212 problems of workshops and conferences, from 63 lists, each checked against newer papers, in this repository | Copied once | Pages for questions of mathematics and computing theory, positions, claims | Root |
| `prize-problems` | The Cooperative Computing Awards and the RSA numbers, in this repository | Copied once | Pages for four primes and one for the RSA numbers, positions | Root |
| `cancer-questions` | 34 Provocative Questions of the National Cancer Institute, in this repository | Copied once | Pages for open questions about cancer, positions | Root |
| `fermi-lat` | NASA's list of gamma-ray sources seen by the Fermi telescope, one FITS file | Once a week | Pages for gamma-ray sources, explained or not, positions | Root |
| `nasa-sentry` | The interface of NASA's Sentry, two requests | Every day | Pages for asteroids that might hit Earth or were cleared, positions | Root |
| `ics-chart` | Git, the International Chronostratigraphic Chart, with the table of boundary points from stratigraphy.org | Once a week | Pages for the start of each geologic age, positions | Root |
| `smithsonian-volcanoes` | The web service of the Smithsonian's Global Volcanism Program, one request | Once a week | Pages for volcanoes that nobody saw erupt, positions | Root |
| `pleiades` | The daily dump of the Pleiades gazetteer, one packed CSV | Once a week | Pages for ancient places whose site is lost, positions | Root |
| `busy-beaver` | The table of holdouts on the wiki of bbchallenge, one page | Once a week | Pages for busy beaver numbers, positions | Root |
| `vista-enhancers` | The table of VISTA enhancers at the UCSC Genome Browser, one request | Once a week | Pages for stretches of DNA tested as switches for genes, positions | Root |
| `gene-control-proteins` | One table of Jolma et al. (2026), in this repository | Copied once | Pages for human proteins that may control genes, and the DNA each one recognizes, positions | Root |
| `medicine-questions` | The open questions of 215 medical papers, in this repository | Copied once | Pages for open questions of 40 medical specialties, positions | Root |
| `minimal-cell` | One table of Breuer et al. (2019), in this repository | Copied once | Pages for genes of unclear function in the minimal cell, positions | Root |
| `designed-binders` | Counts from the data of Overath et al. (2025), in this repository | Copied once | Pages for targets that a protein designed by computer has bound, positions | Root |
| `biology-millennium` | One page, The Millennium Problems for Biology | Once a week | Pages for open challenges in biological design, positions | Root |
| `astronomy-questions` | The open questions of 339 papers in astronomy, in this repository | Copied once | Pages for open questions of the universe, galaxies, stars, planets and life beyond Earth, positions | Root |
| `biology-questions` | The open questions of 306 review articles in biology, in this repository | Copied once | Pages for open questions of cells, plants, animals, microbes and the brain, positions | Root |
| `earth-questions` | The open questions of 98 papers on the Earth, farming and the environment, in this repository | Copied once | Pages for open questions of soil, seas, weather, rivers, forests, crops and livestock, positions | Root |
| `environment-reviews` | The conclusions of 112 reviews of studies, in this repository | Copied once | Pages for what works in farming, soil, forests, rivers and seas, positions | Root |
| `us-faults` | The named faults of the US Geological Survey's database, in this repository | Copied once | Pages for faults that moved in the past 1.6 million years, or may have, positions | Root |
| `tsunamis` | NOAA's Global Historical Tsunami Database, in this repository | Copied once | Pages for tsunamis, real, doubtful or mistaken, positions | Root |
| `impact-craters` | Wikipedia's lists of confirmed and possible impact structures, two pages | Once a week | Pages for craters that may have been made by an impact, positions | Root |
| `engineering-questions` | The open questions of 285 papers on energy and engineering, in this repository | Copied once | Pages for open questions of power grids, batteries, solar and wind power, machines, robots, electronics, signals, buildings, roads and devices for the body, positions | Root |
| `engineering-answers` | Building tests, nuclear safety issues, prizes and greener chemistry of four US agencies, in this repository | Copied once | Pages for engineering questions that were settled or tested, positions | Root |
| `weather-attribution` | 128 studies of World Weather Attribution, in this repository | Copied once | Pages for heatwaves, floods, droughts, fires and storms that climate change made worse, or did not, positions | Root |
| `road-safety` | Two US reviews of what prevents crashes, in this repository | Copied once | Pages for traffic laws, programs and road designs, positions | Root |
| `forensic-methods` | Four US reviews of the methods of crime laboratories, in this repository | Copied once | Pages for methods that work, do not, or are not tested enough, positions | Root |
| `solar-cells` | The efficiency tables of two papers, in this repository | Copied once | Pages for the best measured solar cell of each kind, positions | Root |
| `medical-reversals` | A table in one review of more than 3,000 trials, [Herrera-Perez et al. (2019)](https://doi.org/10.7554/eLife.45183), in this repository | Copied once | Pages for 300 medical practices that a trial overturned, positions | Root |
| `particle-measurements` | The database of the [Review of Particle Physics](https://pdg.lbl.gov/2026/api/index.html), in this repository | Copied once | Pages for 54 properties of particles on which experiments do not agree, positions | Root |
| `physical-reviews` | The conclusions of 153 papers, in this repository | Copied once | Pages for water, carbon removal, materials, chemical engineering, energy, forensic science and how well laboratories agree, positions | Root |
| `accident-investigations` | The causes in 131 reports of the US National Transportation Safety Board, in this repository | Copied once | Pages for what caused crashes, fires, collapses and leaks of planes, ships, trains, roads, bridges and pipelines, positions | Root |
| `uk-accident-reports` | The search of GOV.UK, for the reports of the UK's air, rail and marine accident branches | Once a week | Pages for what caused an accident, where the summary says so, positions | Root |
| `power-failures` | The causes of 35 large blackouts, from Wikipedia, in this repository | Copied once | Pages for why the power failed, positions | Root |
| `engineering-reviews` | The conclusions of 133 papers, in this repository | Copied once | Pages for the power grid, factories, machines, buildings, transport, road safety, devices for the body and waste, positions | Root |
| `chemical-accidents` | 58 closed investigations of the US Chemical Safety Board, in this repository | Copied once | Pages for what caused fires, explosions and toxic leaks, positions | Root |
| `climate-answers` | 58 answers of Skeptical Science, in this repository | Copied once | Pages for old claims about the climate, positions | Root |
| `earth-answers` | 101 answers of the US Geological Survey, NOAA and the World Meteorological Organization, in this repository | Copied once | Pages for common beliefs about earthquakes, volcanoes, the ocean and storms, and for weather records, positions | Root |
| `earth-reviews` | The conclusions of 161 papers, in this repository | Copied once | Pages for water, oceans, weather, natural hazards, maps and fossils, positions | Root |
| `climate-science-report` | 28 rated findings of the Fourth US National Climate Assessment, Volume I (2017), in this repository | Copied once | Pages for droughts, floods, storms, sea level and wind patterns, positions | Root |
| `settled-debates` | Sentences of 73 papers that call an older debate settled, in this repository | Copied once | Pages for settled questions of chemistry, materials, biology, planets and the mathematics of biology, positions | Root |
| `solid-reactions` | The Precursor Genome of the A-Lab, in this repository | Copied once | Pages for pairs of solids that react when heated together, or do not, positions | Root |
| `looted-art`, `spoliation-panel` | Claims for looted and disputed objects from Wikipedia, and 21 reports of a UK panel, in this repository | Copied once | Pages for works that went back, or did not, positions | Root |
| `uk-wrecks` | 542 records of the UK Hydrographic Office, through EMODnet, in this repository | Copied once | Pages for ships whose wreck was seen, positions | Root |
| `isidore-manuscripts` | 507 dates from the catalog of Isidore manuscripts, in this repository | Copied once | Pages for when a manuscript was written, positions | Root |
| `music-manuscripts` | 641 records of the RISM catalog, in this repository | Copied once | Pages for music under a doubtful or wrong composer, positions | Root |
| `history-myths`, `historical-mysteries`, `doubtful-texts`, `science-history` | Facts from Wikipedia's lists and articles, in this repository | Written once | Pages for old beliefs, unexplained events, disputed texts and disputes over who was first, positions | Root |
| `minerals` | Wikipedia's list of recognized minerals, 22 pages | Once a month | Pages for minerals, approved, doubtful or struck out, positions | Root |
| `computing-papers` | The open questions of 252 papers and workshop reports on computing, AI, robotics, statistics and applied mathematics, in this repository | Copied once | Pages for open questions of those subjects, positions | Root |
| `computing-reviews` | The findings of 134 papers on AI, robots, software, search, networks, chips, graphics, forecasting, decisions and statistics, in this repository | Copied once | Pages for questions with an answer, positions | Root |
| `miplib` | The table of the MIPLIB collection, one page | Once a week | Pages for planning problems, solved or not, positions | Root |
| `minlplib` | Two files of MINLPLib | Once a week | Pages for planning problems with curved formulas, positions | Root |
| `scheduling-benchmarks` | Two files of a repository on GitHub | Once a week | Pages for workshop schedules, positions | Root |
| `salesman-tours` | Four pages of the University of Waterloo | Once a week | Pages for shortest round trips, positions | Root |
| `knotinfo` | One table of KnotInfo, in this repository | Copied once | Pages for the unknotting numbers of knots, positions | Root |
| `psplib` | Four files of PSPLIB | Once a week | Pages for sets of ten project schedules, positions | Root |
| `qaplib` | The table of QAPLIB, in this repository | Copied once | Pages for cheapest layouts, positions | Root |
| `steinlib` | The tables of SteinLib, in this repository | Copied once | Pages for sets of cheapest networks, positions | Root |
| `termination-competition` | The results of 2025, from Zenodo, in this repository | Copied once | Pages for collections of rewriting systems, with the answer for each system listed on them, positions | Root |
| `network-verification` | The results of VNN-COMP 2026, counted in this repository | Copied once | Pages for sets of checks on neural networks, positions | Root |
| `hol-light` | Six named theorems on Fourier series, in this repository | Copied once | Pages for theorems, positions | Root |
| `math-comp` | 26 named theorems of a Rocq library, in this repository | Copied once | Four pages for theorems, positions | Root |
| `scheduling-theory` | The tables of Osnabrück University, in this repository | Copied once | Pages for which schedules a computer can always plan quickly, positions | Root |
| `rust-verification` | One page of the Verify Rust Standard Library effort | Once a week | Pages for parts of Rust's library, proved safe or not, positions | Root |
| `verified-programs` | 78 entries of the Archive of Formal Proofs and one page of seL4, in this repository | Copied once | Pages for programs proved correct, positions | Root |
| `long-bets` | 48 pages of Long Bets | Once a month | Pages for bets on the future, won or not yet decided, positions | Root |
| `rebuilt-models` | The conclusions of 74 papers in ReScience C, in this repository | Copied once | Pages for computer models that others built again, positions | Root |
| `armed-conflicts` | 568 wars since 1946 from the Uppsala Conflict Data Program, in this repository | Copied once | Pages for how a war ended, or that it has not, positions | Root |
| `world-bank-projects` | About 560 ratings by the World Bank's Independent Evaluation Group, in this repository | Copied once | Pages for whether a project on tourism, housing, floods, energy and other subjects reached its goals, positions | Root |
| `uk-competition-cases` | Three pages of the search of GOV.UK | Once a week | Pages for whether a merger would harm competition, and how consumer cases ended, positions | Root |
| `exact-numbers` | Four Wikipedia articles | Once a week | Pages for Ramsey numbers, sorting networks, Golomb rulers and kissing numbers, positions | Root |
| `mathlib`, `metamath`, `isabelle-afp` | The named theorems of three proof libraries, in this repository | Copied once | Pages for well-known theorems that no other source has, positions | Root |
| `vibemathed` | One file of VibeMathed | Once a week | Pages for questions of mathematics that people and AI models settled, positions. The count of claims on `/ai` | Root |
| `rediscovered-species` | One table of Scheffers et al. (2011), in this repository | Copied once | Pages for amphibians, birds and mammals that were lost and found again, positions | Root |
| `rewild-lost-species` | Two pages of Re:wild, the species it searches for and those that were found | Once a week | Pages for lost animals, plants and fungi, positions | Root |
| `uniprot` | The search of UniProt, 41 pages of 500 human proteins | Once a week | Pages for human proteins, seen or not, positions | Root |
| `arxiv-problems` | The API of DataCite, which holds arXiv's descriptions, 100 papers a request, for the papers that Left to Solve lists | Once a week | Pages for the problems those papers pose | Root |
| `left-to-solve-science` | Five lists of Left to Solve: `/api/physics`, `/api/biology`, `/api/cs`, `/api/chemistry`, and neurology as a collection of `/api/problems` | Once a day | Pages for about 830 exact questions from these sciences, positions | Root |
| `mathoverflow` | The API of Stack Exchange, about 50 requests, for the questions that Left to Solve lists | Once a week | Pages for well-regarded questions | Root |
| `oeis` | None | Never fetched | Links only | None |

**Settled mathematics.** Lists of open problems name few results that are long proved, so two reference works add them. They open pages like the lists of 4.11, and a page has a name, who proved it and when, and links. Four rules keep them honest:

- A proof that Wikipedia dates after 2023 is left out. Wikipedia adds announced proofs within days, and for a new one we wait for a source that records who checked it. The list of disproved conjectures gives no years, so it is read whole.
- Wikipedia's other lists, such as "Problems solved since 2020", are not read, for the same reason.
- Theorems of physics, economics and engineering rest on a model of the world. Unless one has a formal proof, its page says that the proof covers the model and not the world. Nine that people call theorems and argue about are left out, such as the Coase theorem. They are named in the adapter.
- The paper search of 4.12 does not look for these names, because each paper read costs money.

**Settled questions in other fields.** Four parts of Wikipedia list them in a form that a program can read: solved puzzles of physics, theories that science gave up, scripts that were deciphered and games that were solved. They follow the rules above, and these:

- An answer has to be a few years old: from 2020 or before in physics, from 2023 or before for games, and from 2005 or before for scripts, because scholars argue about those for decades.
- What the list itself calls disputed, claimed or almost finished is left out.
- A theory whose name alone would mislead beside the word "discarded" is left out, such as "Transmutation of species", an old name for evolution. The names are in `names.ts` of the adapter. A new entry gets a page without anybody adding it.
- A theory about health follows the rules for medicine in 4.11.

The other fields have no such list that a program can read. The [audit](data-source-audit.md#settled-questions-outside-mathematics) says what was looked at.

**Problems that Left to Solve lists.** Since 2026-12-24 they get pages from two of its collections, about 3,100 from arXiv and 1,600 from MathOverflow. Left to Solve gives the status. The page itself comes from the paper or the question, and links to it.

- **arXiv.** The abstract has to say in words that something is open. The page quotes those sentences and names the paper and its authors. A withdrawn paper, or an abstract without such a sentence, gets no page.
- **MathOverflow.** A question needs 10 votes and no answer that earned a vote, or 25 votes and no accepted answer. Closed questions are left out, and so are those tagged as advice or as a request for a list. Left to Solve marks some as too vague to state formally, and they are left out too. The page shows the title, who asked, when and the votes in steps, so that a single vote changes nothing. It never shows the text of the question, see the table of terms in 7.3.
- **"Open" is not our finding.** Left to Solve repeats what an author once wrote, and about one in five of its open entries turned out to be solved elsewhere. Its word is therefore stored as `stated_open`, and rule H17 names it as the source.
- **No second page.** An entry gives way when it has the name of a problem we list, names one, or is the source of a Lean statement we list.
- **They come last** in lists that sort by "Suggested", and among search results that match equally well. `isMinor` in `packages/core/src/source-traits.ts` says for which sources this holds.
- **They cost nothing.** No model writes about them, and the paper search of 4.12 does not look for their names.
- **Other sciences.** Since 2026-12-28 its lists of exact questions from physics, biology, chemistry, computer science and neurology get pages too. A proof or an exact computation settles them, not an experiment, so they stand in the tier of proofs: in Theory of computing, and in parts of their own, Mathematical physics, Mathematical biology, Mathematical chemistry and Mathematical neuroscience. That includes 78 single machines that may never halt. A computed bound narrows a question there and never settles it.

The `curated` source exists for a few dozen high-value facts that no machine-readable source carries, such as an independent re-check published as a web page. It is capped at **100 records**. A test enforces it, and reaching it means an adapter is missing. It started with 20 records, and the `sutherland` adapter took over 10 of them the same day. Adapters for other fields are planned in 4.11, and the audit lists the [candidates](data-source-audit.md#candidate-sources-for-other-fields).

## 3. Domain model

### 3.1 Entities

| Entity | Meaning |
| --- | --- |
| **Problem** | A named question with one page, such as the Birch and Swinnerton-Dyer conjecture |
| **Statement** | One precise proposition within a problem. **Status attaches here, never to the problem** |
| **Statement version** | The exact text of a statement at a moment, formal or natural-language, identified by hash |
| **Claim** | Someone says they have proved or disproved one or more statements |
| **Evidence** | An artifact that supports or attacks a claim: paper, Lean proof, checker log, computation |
| **Review** | An examination of a claim by a named person, agent or organization |
| **Assertion** | One dated, attributed value on one status dimension |
| **Position** | What a source says about a statement: open, proved, disproved and so on |
| **Source, source record, snapshot** | An origin, one of its entries, and the raw bytes fetched |
| **Actor** | A person, organization, AI system or tool |
| **Field, prize** | Subject area, and money or recognition attached to a statement |
| **Discrepancy** | A computed disagreement |
| **Explanation** | A versioned plain-language text about a problem |

```mermaid
erDiagram
  PROBLEM ||--o{ STATEMENT : "has parts"
  STATEMENT ||--o{ STATEMENT_VERSION : "worded as"
  STATEMENT }o--o{ STATEMENT : "implies, special case, equivalent"
  CLAIM }o--o{ STATEMENT_VERSION : "proves or disproves"
  CLAIM ||--o{ EVIDENCE : "supported by"
  CLAIM ||--o{ REVIEW : "examined in"
  ASSERTION }o--|| CLAIM : "about"
  POSITION }o--|| STATEMENT : "about"
  SOURCE ||--o{ SOURCE_RECORD : publishes
  SOURCE_RECORD ||--o{ POSITION : states
  PROBLEM ||--o{ EXPLANATION : "explained by"
  STATEMENT ||--o{ DISCREPANCY : "disputed in"
```

**Why statements carry the status.** "Is BSD solved?" has no single answer. Under one problem page the rank part over ℚ has a machine-checked proof claim, the full formula over ℚ is open, and the version over number fields is open. Three statements, three headlines, one page.

### 3.2 Canonical identifiers

| Entity | Format | Example |
| --- | --- | --- |
| Problem | `P` + integer | `P7` |
| Statement | `S` + integer | `S21` |
| Statement version | statement ID + `.v` + integer | `S21.v2` |
| Claim | `C` + integer | `C340` |
| Evidence, review | `E` or `R` + integer | `E912` |
| Assertion, position | `a_` or `o_` + first 16 hex digits of a content hash | `a_9f31c02b77de4410` |

Rules:

1. Integers are issued from one ledger file per type (`ids/*.ndjson`), in order, and are **never reused**.
2. An ID says nothing about the content. Titles live in slugs, which can change.
3. The canonical URL is `https://whatssettled.com/p/P7-birch-swinnerton-dyer`. `/p/P7` and any wrong slug redirect to it with a 301.
4. Statement anchors are `#S21`. A claim is `/p/P7-...#C340`.
5. Statements are numbered independently of problems, so a statement can move to another problem and keep its ID.

**Merge.** When two problems are one, the lower number survives. The other becomes `merged`, its URL redirects, its ID resolves in the API with `redirected_from`, and its aliases, statements and claims move. Merging statements works the same way and needs an accepted `equivalent` or `same` relation.

**Split.** The original ID stays with the statement whose version hash it was first issued for. The rest get new IDs and a `split_from` record. Claims follow the statement version they were attached to. A claim that cannot be placed goes to the review queue and is shown as "not yet assigned to a part".

**Guarantee, printed on the methodology page:** every ID ever published will resolve to the thing, to its successor, or to a page explaining why it was removed.

### 3.3 Status model

#### Dimensions

Every assertion has a dimension, a value, a subject and an actor.

| Dimension | Values | Subject | Who can assert it |
| --- | --- | --- | --- |
| `claimed` | `asserted`, `withdrawn` | Claim | The claimant, or a source reporting them |
| `formalized` | `statement_only`, `partial_proof`, `full_proof` | Claim | Claimant, registry, checker |
| `machine_checked` | `passed`, `partial`, `failed` | Claim | Anyone who names the checker, version and commit |
| `replicated` | `passed`, `partial`, `failed` | Claim | An actor who is **not** a claimant and re-ran the check or re-derived the result |
| `agent_reviewed` | `no_issue_found`, `issue_found`, `inconclusive` | Claim, or a translation | A named AI system |
| `human_reviewed` | `no_issue_found`, `issue_found`, `inconclusive` | Claim, or a translation | A named person who is not a claimant |
| `community_accepted` | `accepted`, `contested` | Claim | A journal, academy or prize body, with a link. Never the site |
| `refuted` | `disputed`, `refuted`, `rebutted` | Claim | Anyone with linked evidence |
| `superseded` | `superseded` | Claim or statement version | Source or curator, naming the replacement |

`formalized` and `machine_checked` differ on purpose. A complete Lean file that nobody ran is formalized only.

**Not stated is not "no".** A missing assertion displays as "No record", with the date we last looked.

#### Positions

A source's own verdict is stored as a position with one of these values: `open`, `stated_open`, `claimed`, `proved`, `disproved`, `solved_unspecified`, `independent`, `prize_undecided`, `prize_awarded`. The source's original word is kept beside it. Mapping:

| Source says | Position |
| --- | --- |
| Formal Conjectures `research open` | `open` |
| Formal Conjectures `research solved`, tagged as a yes-or-no question | `disproved` when the statement is a negation, otherwise `proved`. The repository [negates the statement](https://github.com/google-deepmind/formal-conjectures/blob/main/CONTRIBUTING.md) when the answer is no |
| Formal Conjectures `research solved`, anything else | `disproved` when it negates a `∀`, otherwise `solved_unspecified`. A negated `∃` can be the conjecture itself |
| Left to Solve `open` with `claimed: true` | `claimed`. The site knows of a public claim and still lists the problem as open |
| Left to Solve `open` or `unformalized`, with `pending: true` | `claimed`. Lean accepted a proof. The site counts the problem as solved only once reviewers confirm that the formal statement says what the problem says |
| Left to Solve `open` or `unformalized` | `open` |
| Left to Solve `open`, for a problem from arXiv or MathOverflow | `stated_open`. It was open when somebody asked, and nobody says that they looked again |
| Left to Solve `solved: true`, for the same problems | `claimed`. It means that a proof was sent to the site |
| Left to Solve `known`, or any entry with `solved: true` | `solved_unspecified` |
| Left to Solve `warmup` | None. It is a practice problem |
| Erdős `open`, `falsifiable`, `verifiable`, `decidable` | `open`, keeping the original word on display |
| The same words followed by `(Lean)` | `claimed`. The database's guide says that a proof has passed Lean and that no person has yet read it |
| Erdős `proved`, `disproved`, `solved` | `proved`, `disproved`, `solved_unspecified` |
| Erdős `independent` | `independent` |
| Erdős `not provable`, `not disprovable` | `open`. The guide says these are open in general, with one direction ruled out |

#### Transitions

Assertions are never edited or deleted. The current value for a (subject, dimension, actor) is the newest one. Allowed moves:

- `claimed`: `asserted` to `withdrawn`, and back only with new evidence.
- `refuted`: `disputed` to `refuted` or `rebutted`. A later `disputed` starts a new round.
- `machine_checked`, `replicated`, reviews: any to any, because a re-run can change the result.
- `community_accepted`: `contested` to `accepted`, or the reverse.
- A new version of a statement does not inherit assertions. The page shows "Checked against an earlier wording" until someone asserts again, or until the two versions have the same normalized hash.

#### Conflicts

If two actors differ on one dimension, both are shown. The combined display value is, in order: `failed` or `issue_found` if any actor reports it, otherwise the strongest pass, with the note "1 of 3 disagrees". A problem report is therefore never outvoted.

#### Headline

A headline is computed for each statement. Rules H1 to H9 use only claims whose effect covers the whole statement. First compute the level of each claim that is neither withdrawn, superseded nor refuted:

| Level | Condition |
| --- | --- |
| 1 | Claimed, no public evidence |
| 2 | Evidence is public |
| 3 | `machine_checked: passed`, only by the claimant |
| 4 | `machine_checked: passed` by a non-claimant, or `replicated: passed` |
| 5 | Level 2 or more, and `human_reviewed: no_issue_found` |
| 6 | `community_accepted: accepted` |

Then take the first matching rule, using the claim with the highest level:

| Rule | Condition | Headline (verb is "proof" or "disproof") |
| --- | --- | --- |
| H1 | Two live claims at level 3 or more with opposite results | Conflicting claims. Both have passed computer checks. |
| H2 | Best claim has an unresolved `disputed` | A proof is claimed, and the claim is disputed. |
| H3 | Level 6 | Proved, and accepted by {body}. |
| H4 | Level 5, with level 4 also met | A proof is claimed. Computer-checked independently and read by a named expert. |
| H5 | Level 5 | A proof is claimed and has been read by a named expert. |
| H6 | Level 4 | A proof is claimed and independently computer-checked. No named expert review yet. |
| H7 | Level 3 | A proof is claimed. Only the authors' own computer check is on record. |
| H8 | Level 2 | A proof is claimed. No check is on record yet. |
| H9 | Level 1 | A proof is claimed, but it is not public. |
| H16 | No live claim, a position of `proved`, `disproved`, `solved_unspecified` or `independent`, and no source that differs | Settled, according to {source}. |
| H18 | `partly_settled`, on a page about a whole collection | Settled in part, according to {source}. |
| H10 | The same, and another source differs | Listed as settled by {source}. We hold no proof record. |
| H11 | No live claim, a past claim was withdrawn or refuted | Open. An earlier claim was {withdrawn or refuted}. |
| H15 | An automatic reader found a paper or a post that says the statement is settled, see 4.12 | Open. (A paper or a post) says this is settled. We know of no check of it. |
| H12 | The only live claims have the effect `partial` | Open. Partial results are claimed. |
| H14 | A source has the position `claimed`, and we hold no claim | {source} notes a claim. We hold no record of it. |
| H17 | A source has the position `stated_open`, and none has `open` | Listed as open by {source}. We have not checked whether it still is. |
| H19 | None of the above, and a paper that names the problem has not been read, or could not be, see 4.12 | Open. A paper names this problem, and we have not read it yet. |
| H13 | Otherwise | Open. We know of no claimed proof. On a page with news, "Listed as open." |

If a discrepancy is open, append: "{N} source(s) still say {value}." For `claimed`, the value reads "open, with a proof claimed".

Details the table leaves open, as built:

- **Who is independent.** An AI system or tool counts with whoever runs it. A lab's own system cannot confirm the lab's claim.
- **Disputes.** The claimants' own rebuttal is shown, but it does not settle a dispute that someone else raised.
- **Failed checks.** When any check failed or found an issue, append: "A check has reported a problem." H8 then says "No passed check", as it does when the only check covers a part. H6 leaves out "No named expert review yet" if a person has reviewed it.
- **H1.** If the two claims were not both checked by computer, say "Each has passed a check."
- **Partial claims.** "No live claim" in H10 and H11 means no live claim about the whole statement, so a partial result never hides that a source lists the statement as settled.
- **Earlier wording.** If the best claim is about a formal wording that has been replaced, append: "It is about an earlier wording of the statement."
- **H14** exists because "We know of no claimed proof" is false when a source we read knows of one. It begins with "Open." only if a source has the position `open`. Otherwise the word would be our own finding.
- **H15** says "open" because an unread paper is no evidence, and a post even less. It needs one that is not withdrawn and rests on no unproved assumption.
- **H19** exists for the same reason as H14. It names no source and takes no side, and it is no news in the list of recent changes. The reader usually replaces it within a day.
- **H16** comes after claims. A list can count a proof within days, and then the record of who checked it says more. In lists of problems its status is "Settled".
- **H10**, **H14**, **H16** and **H17** name only sources that are `live` or `degraded`, and never a copy.

The table lives in one file, `packages/core/src/headline.ts`, carries a version number, and is printed on the methodology page. The word "solved" never appears in a headline.

The problem page headline is the list of its main statements' headlines. It is not combined into one.

### 3.4 Provenance

Every assertion and position must carry:

| Field | Meaning |
| --- | --- |
| `actor_id` | Who says so |
| `method` | `reported`, `ran_checker`, `read`, `extracted_by_model`, `curated`, `derived` |
| `method_detail` | Tool and version, or rule name and version |
| `asserted_at` | When they said it. Null if the source gives no date |
| `observed_at` | When we saw it. Never null |
| `source_record_version_id` | The record it came from |
| `source_url` | A public link a reader can open |
| `statement_version_id` | The exact wording it applies to |

A missing `asserted_at` displays as "seen on {observed_at}", never as if the source gave the date. Left to Solve has no status dates, so this is common.

**Snapshots and replay.** Each fetch stores the raw bytes, gzipped, in R2 at `raw/{source}/{yyyy}/{mm}/{dd}/{run_id}/items.ndjson.gz` with a SHA-256. One run makes one file, holding every page or file that was read. For git sources that includes the commit hash. Rules:

- Identical bytes are stored once, by hash. A run that changes no record stores nothing.
- Keep every snapshot for 90 days, then the first of each month for ever.
- `pnpm replay --from 2027-01-01` rebuilds the records from snapshots with the current parsers, writes to a scratch directory and prints a diff. This is how a parser fix reaches old data.

### 3.5 Statement versions and translation

- The hash of a formal statement is taken after normalizing whitespace, comments and docstrings. It also records the Lean toolchain and the Mathlib commit, because the same text can change meaning when a definition changes.
- A claim attaches to a **statement version**. If the source changes the statement, the claim stays with the old version until re-checked.
- Every natural-language wording is a statement version with `kind = 'natural'` and a `translates` link to a formal version.
- **Fidelity is its own claim type.** A claim of type `fidelity` says "this wording means the same as that one". It uses the same dimensions, mostly `agent_reviewed` and `human_reviewed`. A mis-stated formalization is recorded as `fidelity` with `refuted: refuted`.
- When fidelity is refuted, every proof attached to that version is shown as "Proves a different statement than intended".

### 3.6 Identity resolution

#### Rules that accept automatically

Rules run in order. The first match wins and its name is stored as provenance.

| Rule | Signal | Expected precision |
| --- | --- | --- |
| `A1` | Same source, same source ID as before | 1.00 |
| `A2` | Exact Lean declaration name from a source that declares `formal-conjectures` as upstream | 1.00 |
| `A3` | Exact Lean name, and the normalized statement hash is equal | 1.00 |
| `A4` | Erdős number equals the number in `ErdosProblems/N.lean` | 0.99 for the problem. Parts are matched only by A2 or A3 |
| `A5` | A `formal_proof` link in the declaration points at the evidence URL or Palomar ID | 0.99 |
| `A6` | Same external ID (DOI, arXiv ID with the same theorem label, Palomar ID) | 0.98 |
| `A10` | The claim's own Lean theorem has the name and the wording of the statement | 0.99 |

Expected precision is an *estimate*. Measured on 2026-12-24 on 200 pairs of real entries: none of the 73 pairs that must stay apart was joined, and 115 of the 127 that belong together were. The other 12 share only a title, which is never enough. Claude labeled the pairs, and no mathematician has checked the labels, so this measures the rules and not the sources.

As built:

- **A problem is one Formal Conjectures file or one Erdős number.** The declaration `erdos_N` in the file of number N is the whole problem, and everything else there is a part or a variant. A file with no such declaration still gets a statement for the whole, so the number has something to attach to.
- **IDs survive change.** They come from the ledgers and from where earlier runs attached each entry. A declaration that disappears while another with the same text appears in its file is a rename and keeps its ID. An entry that leaves every source is `removed`, never deleted.
- **A5 attaches a claim.** It joins a claim to a statement when the declaration links to its Palomar entry, or to a file on GitHub that holds its proof, at any commit. A link to a whole repository says too little and joins nothing. When one file proves several claims, none is joined and the run reports it.
- **A10 attaches a claim by what it states.** `openai-math` gives the text of each theorem in its challenge files. When the end of the theorem's name is a full Lean name we list and the text after the name is the same, the claim joins that statement, for the wording it repeats. Tried on 473 challenge files on 2026-12-27: 14 pairs fit, 13 of them already joined by hand or by Andrew Sutherland's checks, none wrongly. The same words can rest on other definitions. That is for a check to find, and the page says that none is on record.
- **A3 and A6 are not built.** Nothing has needed them.
- **A source can name the statement itself.** `sutherland` gives a file in Formal Conjectures and the end of a declaration's name, where the text is the same. It must fit exactly one declaration.
- **A claim's direction** comes from what Formal Conjectures says about the statement, unless a curated link states it. A curated link wins.
- **A claim about nothing we list gets no ID.** It is counted and waits in the source's records. A claim that once had an ID keeps it.
- **A claim stays with the wording it was made about.** When a formal statement changes, the page says the claim is about an earlier wording, until a newer check covers the new one.
- **A person's reference counts.** An entry of a hand-written source (`curated` or `prize_body`) attaches by an exact Lean name.
- **One record is about one statement.** A source that covers two gives each its own record. The run stops otherwise.
- **A wrong match is taken back whole.** Positions are otherwise only ever added. An entry that no longer matches loses its positions, and the disagreements that rested on them go too, because the mistake was ours and not the source's.
- **Copy or own opinion.** An entry with an upstream is a copy while it repeats something the upstream says or once said, or while it says `open`. Any other answer is that site's own, and it stays so after the upstream comes to agree. This matters: Left to Solve copies its list from Formal Conjectures, and marks its own solutions on it.

#### Signals that only propose

A proposal gets a score from 0 to 1. It is the sum of the weights that apply, capped at 1.

| Signal | Weight |
| --- | --- |
| Exact Lean name, different or unknown hash | 0.60 |
| Shared reference (same paper cited as the origin) | 0.25 |
| Title or alias equal after normalizing | 0.35 |
| Title trigram similarity of 0.6 or more | 0.15 |
| Shared OEIS number | 0.15 |
| Same subject code | 0.05 |
| Model comparison says "same statement" | 0.20 |
| Model comparison says "variant" | Relation set to `variant`, not `same` |

Not built yet: the subject code and the two model comparisons. So far the queue is far from needing them.

- **0.50 or more:** goes to the review queue.
- **Below 0.50:** discarded, but counted.
- **No score is ever accepted automatically.** Only rules A1 to A6 and A10 accept. Section 4.11 adds A7 and A8 for other fields.

#### Relations

`same`, `equivalent` (needs a cited proof), `implies`, `special_case_of`, `generalizes`, `variant_of`, `negation_of`. Status flows only along proved logic: a proof of A gives a *derived* assertion on B when `A implies B` is itself backed by evidence. Derived assertions are labeled and never raise a level above 4. Nothing flows along `variant_of`.

Example: Formal Conjectures [proves in Lean](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Millennium/BSD.lean) that the strong form implies the weak form. The rank proof therefore says nothing about the strong form.

#### Review queue

- The table `match_decisions`, shown by `pnpm queue --data <data repository>`. No admin site.
- Each item shows the entry beside the statement, with the signals.
- `pnpm queue <id> same|variant|different` adds the answer to `curation/matches.yaml`. It takes effect once merged and is never asked again. To skip an item, leave it.
- Nothing depends on the queue being answered. An unanswered item is a missed comparison and never a wrong one.
- Ranked by impact: featured problem 100, would change a headline 50, would close a disagreement 20, plus 10 times the score.
- **Hard cap of 25.** Lower-ranked items wait unseen. Items unanswered for 60 days are dropped and return only on a new signal.

#### Expected match quality

| Pair | Expected | Basis |
| --- | --- | --- |
| Left to Solve catalog to Formal Conjectures | 99% automatic | Measured, 3,907 of 3,925 |
| Erdős database to Formal Conjectures | 90% or more automatic for problems, about 80% for the main part | Measured, 203 files have no single main theorem |
| Formal Conjectures to Palomar | 100% of the links | Measured on 2026-12-24, all 566 linked entries exist |
| openai/math to problems | A few percent, the rest unlinked | Measured on 2026-12-24. Most families are about questions no registry lists |
| Crescent to problems | Manual once, 33 claims | 11 are about a statement we list |

### 3.7 Discrepancies

Computed on every run for each statement. A record keeps its `first_seen` date while it stays open. Rules run in this order, and one pair of positions gets one type:

| Type | Rule | Reader wording |
| --- | --- | --- |
| `stale_copy` | Position is derived, equals the upstream value at the pinned commit, and differs from the upstream now | "{B} copied {A} on {date}. {A} has changed since." |
| `variant_mismatch` | A source names a claim, and attaches it to a statement that our claim record does not list, and the two are related. **Raised by no rule yet** | "{A} and {B} are talking about different versions." |
| `prize_lag` | The source is a prize body, its prize is undecided, and a claim has level 4 or more | "The prize process has its own rules and timetable." |
| `position_conflict` | Two independent positions differ between `open` and a settled value, or between `proved` and `disproved` | "{A} and {B} disagree." |
| `review_pending` | One independent position is `claimed` and another is settled | "{A} counts a proof that {B} has not accepted yet." |
| `evidence_ahead` | An independent position is `open` or `claimed`, and a claim has level 4 or more | "A checked proof is on record that {A} does not reflect yet." |
| `internal_conflict` | One source has two records of the same statement with different values | "{A} lists this twice, with different answers." |
| `claim_disputed` | A live claim has an unresolved `disputed` | "The proof itself is disputed." |

As built:

- **Yes against no.** `proved` and `disproved` depend on how a question was put. They are compared only when both sources are known to use the same wording, so never when a position was matched by number (A4). The four such pairs we read were the same fact asked the other way round, different parts, or unclear.
- **`review_pending` is a difference in policy.** The Erdős database links a Lean proof and keeps "open" until a person has read it. It is kept apart so that it does not inflate the disagreements.
- **`variant_mismatch` is not raised.** No source we read says which claim its "claimed" is about. The nearest rule, a "claimed" beside a sibling statement that has a claim, was tried on live data on 2026-12-24: it found 32 cases, mostly an easier variant or one part of an Erdős problem, and nothing to show that a source had mixed two up. It waits for a source that names the claim.
- **A source is behind once.** When several checked proofs exist, `evidence_ahead` and `prize_lag` name the strongest.
- **A disagreement keeps its ID** while the same two sources disagree about the same statement, even if their words change. When it ends it is closed and kept.

Tone matters: "does not reflect yet" describes a difference and does not say the source is wrong. Waiting for review is a legitimate policy.

**Ranking on the index page:** featured problems first, then `position_conflict`, `review_pending`, `evidence_ahead`, `variant_mismatch`, `claim_disputed`, `prize_lag`, `internal_conflict`, `stale_copy`. Within a type, main statements come before parts and variants, then newest first. Stale copies are grouped by source when there are more than five, so they do not bury the rest.

### 3.8 Schema

SQLite dialect, managed with Drizzle. Times are ISO 8601 UTC text. JSON columns hold valid JSON. Tables marked **R** are records, stored as one `.ndjson` file each in the data repository and never edited in place. Tables marked **D** are derived and rebuilt on every run. The built form is `packages/db/src/schema.ts`; it has no column defaults, because every record states every column.

```sql
PRAGMA foreign_keys = ON;

-- R: origins
CREATE TABLE sources (
  id              TEXT PRIMARY KEY,               -- 'formal-conjectures'
  name            TEXT NOT NULL,
  home_url        TEXT NOT NULL,
  license_spdx    TEXT,                           -- null means unknown
  license_note    TEXT,
  attribution     TEXT NOT NULL,                  -- text shown to readers
  kind            TEXT NOT NULL CHECK (kind IN ('registry','claimant','checker','prize_body','index','curated','reference')),
  upstream_id     TEXT REFERENCES sources(id),    -- lineage
  stale_after_h   INTEGER NOT NULL DEFAULT 48,
  adapter_kind    TEXT NOT NULL CHECK (adapter_kind IN ('git','json-api','file','tap','feed','html','none')),
  mode            TEXT NOT NULL DEFAULT 'sweep' CHECK (mode IN ('sweep','lookup')),
  cadence         TEXT CHECK (cadence IN ('every-run','daily','weekly','monthly')),
  state           TEXT NOT NULL DEFAULT 'shadow' CHECK (state IN ('candidate','shadow','live','degraded','retired','hidden'))
);

-- R: one row per adapter run
CREATE TABLE runs (
  id              TEXT PRIMARY KEY,               -- ULID
  source_id       TEXT NOT NULL REFERENCES sources(id),
  started_at      TEXT NOT NULL,
  finished_at     TEXT,
  outcome         TEXT NOT NULL CHECK (outcome IN ('ok','partial','failed','unchanged','held')),
  upstream_version TEXT,                          -- commit, ETag or release
  parser_version  TEXT NOT NULL,
  counts_json     TEXT NOT NULL DEFAULT '{}',
  error           TEXT
);

-- R: raw bytes held in R2
CREATE TABLE snapshots (
  sha256          TEXT PRIMARY KEY,
  run_id          TEXT NOT NULL REFERENCES runs(id),
  source_id       TEXT NOT NULL REFERENCES sources(id),
  r2_key          TEXT NOT NULL,
  url             TEXT NOT NULL,
  bytes           INTEGER NOT NULL,
  fetched_at      TEXT NOT NULL
);

-- R: an entry in a source, and its versions
CREATE TABLE source_records (
  id              TEXT PRIMARY KEY,               -- '{source_id}:{native_id}'
  source_id       TEXT NOT NULL REFERENCES sources(id),
  native_id       TEXT NOT NULL,
  url             TEXT NOT NULL,
  first_seen      TEXT NOT NULL,
  last_seen       TEXT NOT NULL,
  gone_at         TEXT,                           -- missing from the source since
  UNIQUE (source_id, native_id)
);
CREATE TABLE source_record_versions (
  id              TEXT PRIMARY KEY,               -- '{source_record_id}@{first 16 hex of content_hash}'
  source_record_id TEXT NOT NULL REFERENCES source_records(id),
  content_hash    TEXT NOT NULL,
  snapshot_sha256 TEXT REFERENCES snapshots(sha256),
  run_id          TEXT NOT NULL REFERENCES runs(id),
  title           TEXT,
  fields_json     TEXT NOT NULL,                  -- parsed facts only, no restricted prose
  derived_from    TEXT,                           -- upstream record ID, if copied
  derived_version TEXT,                           -- upstream commit it was copied at
  observed_at     TEXT NOT NULL,
  UNIQUE (source_record_id, content_hash)
);

-- R: subjects
CREATE TABLE fields (
  id              TEXT PRIMARY KEY,               -- 'mathematics/number-theory'
  parent_id       TEXT REFERENCES fields(id),
  name            TEXT NOT NULL,
  scheme_code     TEXT,                           -- MSC code such as '11'
  openalex_id     TEXT,                           -- subject in the shared tree
  tier            TEXT NOT NULL CHECK (tier IN ('formal','computational','empirical','interpretive','security'))
);
CREATE TABLE problems (
  id              TEXT PRIMARY KEY,               -- 'P7'
  slug            TEXT NOT NULL,
  title           TEXT NOT NULL,
  lifecycle       TEXT NOT NULL DEFAULT 'active' CHECK (lifecycle IN ('active','merged','split','removed')),
  successor_id    TEXT REFERENCES problems(id),
  featured_rank   INTEGER,                        -- null means not featured
  created_at      TEXT NOT NULL
);
CREATE TABLE problem_fields (
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  field_id        TEXT NOT NULL REFERENCES fields(id),
  PRIMARY KEY (problem_id, field_id)
);
CREATE TABLE aliases (
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  alias           TEXT NOT NULL,
  norm            TEXT NOT NULL,                  -- lower case, accents and punctuation removed
  kind            TEXT NOT NULL CHECK (kind IN ('name','abbreviation','lean_name','source_id','external_id')),
  PRIMARY KEY (problem_id, norm, kind)
);
CREATE TABLE statements (
  id              TEXT PRIMARY KEY,               -- 'S21'
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  role            TEXT NOT NULL CHECK (role IN ('main','part','variant','special_case','generalization')),
  label           TEXT NOT NULL,                  -- 'Rank part, over Q'
  sort            INTEGER NOT NULL DEFAULT 0,
  lifecycle       TEXT NOT NULL DEFAULT 'active' CHECK (lifecycle IN ('active','merged','removed')),
  successor_id    TEXT REFERENCES statements(id)
);
CREATE TABLE statement_versions (
  id              TEXT PRIMARY KEY,               -- 'S21.v2'
  statement_id    TEXT NOT NULL REFERENCES statements(id),
  kind            TEXT NOT NULL CHECK (kind IN ('formal','natural')),
  language        TEXT NOT NULL,                  -- 'lean4', 'en'
  body            TEXT,                           -- null when the license forbids display
  norm_hash       TEXT NOT NULL,
  lean_name       TEXT,
  context_json    TEXT NOT NULL DEFAULT '{}',     -- toolchain, commit, file, line. Other tiers: population, measure, dataset
  translates_id   TEXT REFERENCES statement_versions(id),
  source_record_version_id TEXT REFERENCES source_record_versions(id),
  license_spdx    TEXT,
  created_at      TEXT NOT NULL,
  UNIQUE (statement_id, kind, language, norm_hash)
);

-- R: who
CREATE TABLE actors (
  id              TEXT PRIMARY KEY,               -- 'openai', 'andrew-sutherland'
  name            TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('person','organization','ai_system','tool','site','team')),
  url             TEXT,
  operator_id     TEXT REFERENCES actors(id)      -- who runs an AI system or tool
);

-- R: claims and evidence
CREATE TABLE claims (
  id              TEXT PRIMARY KEY,               -- 'C340'
  kind            TEXT NOT NULL CHECK (kind IN ('result','fidelity','relation')),
  title           TEXT NOT NULL,
  claimed_at      TEXT,
  not_shown       TEXT,                           -- what the claim leaves open
  source_url      TEXT NOT NULL,
  source_record_id TEXT REFERENCES source_records(id),
  supersedes_id   TEXT REFERENCES claims(id)
);
CREATE TABLE claim_actors (
  claim_id        TEXT NOT NULL REFERENCES claims(id),
  actor_id        TEXT NOT NULL REFERENCES actors(id),
  role            TEXT NOT NULL CHECK (role IN ('claimant','formalizer','submitter')),
  PRIMARY KEY (claim_id, actor_id, role)
);
CREATE TABLE claim_statements (
  claim_id        TEXT NOT NULL REFERENCES claims(id),
  statement_version_id TEXT NOT NULL REFERENCES statement_versions(id),
  effect          TEXT NOT NULL,                  -- checked in code by tier: 'proves', 'disproves', 'partial', 'independent', 'translates'
  match_rule      TEXT NOT NULL,                  -- 'A5', 'A10' or 'curated'
  PRIMARY KEY (claim_id, statement_version_id)
);
CREATE TABLE evidence (
  id              TEXT PRIMARY KEY,               -- 'E912'
  claim_id        TEXT NOT NULL REFERENCES claims(id),
  kind            TEXT NOT NULL CHECK (kind IN ('paper','lean_proof','checker_log','computation','dataset','web_page')),
  url             TEXT NOT NULL,
  version_ref     TEXT,                           -- commit, DOI version, Palomar version
  external_id     TEXT,
  details_json    TEXT NOT NULL DEFAULT '{}',     -- axioms, toolchain, theorem names
  stance          TEXT NOT NULL DEFAULT 'supports' CHECK (stance IN ('supports','attacks'))
);
CREATE TABLE reviews (
  id              TEXT PRIMARY KEY,
  claim_id        TEXT NOT NULL REFERENCES claims(id),
  reviewer_id     TEXT NOT NULL REFERENCES actors(id),
  scope           TEXT NOT NULL,                  -- what was and was not examined
  url             TEXT NOT NULL,
  reviewed_at     TEXT
);

-- R: append-only
CREATE TABLE assertions (
  id              TEXT PRIMARY KEY,               -- content hash
  claim_id        TEXT REFERENCES claims(id),
  statement_version_id TEXT REFERENCES statement_versions(id),
  dimension       TEXT NOT NULL,                  -- validated against dimensions.ts
  value           TEXT NOT NULL,
  actor_id        TEXT NOT NULL REFERENCES actors(id),
  method          TEXT NOT NULL CHECK (method IN ('reported','ran_checker','read','extracted_by_model','curated','derived')),
  method_detail   TEXT,
  evidence_id     TEXT REFERENCES evidence(id),
  review_id       TEXT REFERENCES reviews(id),
  source_record_version_id TEXT REFERENCES source_record_versions(id),
  source_url      TEXT NOT NULL,
  asserted_at     TEXT,
  observed_at     TEXT NOT NULL,
  CHECK (claim_id IS NOT NULL OR statement_version_id IS NOT NULL)
);
CREATE TABLE positions (
  id              TEXT PRIMARY KEY,
  statement_id    TEXT NOT NULL REFERENCES statements(id),
  source_id       TEXT NOT NULL REFERENCES sources(id),
  value           TEXT NOT NULL,                  -- checked in code by tier, see 3.3 and 4.11
  original_word   TEXT NOT NULL,
  said_by         TEXT REFERENCES actors(id),     -- set when the source passes on somebody's verdict
  match_rule      TEXT NOT NULL,
  derived_from_position TEXT REFERENCES positions(id),
  source_record_version_id TEXT REFERENCES source_record_versions(id),
  source_url      TEXT NOT NULL,
  asserted_at     TEXT,
  observed_at     TEXT NOT NULL
);
CREATE TABLE relations (
  from_statement  TEXT NOT NULL REFERENCES statements(id),
  to_statement    TEXT NOT NULL REFERENCES statements(id),
  kind            TEXT NOT NULL CHECK (kind IN ('equivalent','implies','special_case_of','generalizes','variant_of','negation_of','split_from')),
  evidence_url    TEXT,
  decided_by      TEXT NOT NULL,                  -- rule name or actor ID
  decided_at      TEXT NOT NULL,
  PRIMARY KEY (from_statement, to_statement, kind)
);
CREATE TABLE match_decisions (
  id              TEXT PRIMARY KEY,               -- hash of the pair
  left_ref        TEXT NOT NULL,
  right_ref       TEXT NOT NULL,
  score           REAL NOT NULL,
  signals_json    TEXT NOT NULL,
  state           TEXT NOT NULL CHECK (state IN ('queued','same','variant','different','expired')),
  decided_by      TEXT REFERENCES actors(id),
  decided_at      TEXT
);

-- R: extras
CREATE TABLE prizes (
  id              TEXT PRIMARY KEY,
  statement_id    TEXT NOT NULL REFERENCES statements(id),
  name            TEXT NOT NULL,
  amount          INTEGER,
  currency        TEXT,
  body_id         TEXT REFERENCES actors(id),
  source_url      TEXT NOT NULL
);
CREATE TABLE papers (                             -- found by a feed, see 4.12
  id              TEXT PRIMARY KEY,               -- 'arxiv:2612.34365'
  source_id       TEXT NOT NULL REFERENCES sources(id),
  kind            TEXT NOT NULL,                  -- paper | post
  title           TEXT NOT NULL,
  authors_json    TEXT NOT NULL,
  url             TEXT NOT NULL,
  version_date    TEXT NOT NULL,
  withdrawn       INTEGER NOT NULL,
  found_at        TEXT NOT NULL
);
CREATE TABLE paper_problems (
  paper_id        TEXT NOT NULL REFERENCES papers(id),
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  match_rule      TEXT NOT NULL CHECK (match_rule IN ('number','name')),
  says            TEXT CHECK (says IN ('settles','partial','about','mentions')),  -- NULL until read
  conditional     INTEGER NOT NULL,
  statement_ids_json TEXT NOT NULL,               -- what it says it settles
  quote           TEXT,                           -- the authors' words, verbatim
  read_by         TEXT,                           -- model and prompt version
  read_at         TEXT,
  PRIMARY KEY (paper_id, problem_id)
);
CREATE TABLE explanations (
  id              TEXT PRIMARY KEY,               -- 'P7.en.v3'
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  language        TEXT NOT NULL DEFAULT 'en',
  version         INTEGER NOT NULL,
  body_json       TEXT NOT NULL,                  -- sections, see 4.6
  citations_json  TEXT NOT NULL,
  based_on_json   TEXT NOT NULL,                  -- statement version IDs used
  state           TEXT NOT NULL CHECK (state IN ('draft','ai_checked','human_reviewed','out_of_date','withdrawn')),
  model           TEXT,
  prompt_version  TEXT,
  reviewer_id     TEXT REFERENCES actors(id),
  created_at      TEXT NOT NULL,
  UNIQUE (problem_id, language, version)
);
CREATE TABLE questions (                          -- one line for lists, see 4.6
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  language        TEXT NOT NULL,
  text            TEXT NOT NULL,
  based_on_json   TEXT NOT NULL,                  -- statement version IDs used
  state           TEXT NOT NULL CHECK (state IN ('ai_checked','out_of_date','withdrawn')),
  model           TEXT NOT NULL,
  prompt_version  TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  PRIMARY KEY (problem_id, language)
);
CREATE TABLE computer_checks (                    -- open problems a computer could settle, see 4.6
  problem_id      TEXT PRIMARY KEY REFERENCES problems(id),
  kind            TEXT NOT NULL CHECK (kind IN ('calculation','example')),
  object          TEXT NOT NULL,                  -- what the program would check
  based_on_json   TEXT NOT NULL,                  -- statement version IDs used
  state           TEXT NOT NULL CHECK (state IN ('ai_checked','out_of_date','withdrawn')),
  model           TEXT NOT NULL,
  prompt_version  TEXT NOT NULL,
  created_at      TEXT NOT NULL
);
CREATE TABLE outcomes (                           -- the answer to a settled question, see 4.6
  problem_id      TEXT PRIMARY KEY REFERENCES problems(id),
  explanation_id  TEXT NOT NULL REFERENCES explanations(id), -- the text whose question it answers
  body_json       TEXT NOT NULL,
  citations_json  TEXT NOT NULL,
  based_on_json   TEXT NOT NULL,                  -- statement version IDs used
  state           TEXT NOT NULL CHECK (state IN ('ai_checked','out_of_date','withdrawn')),
  model           TEXT NOT NULL,
  prompt_version  TEXT NOT NULL,
  created_at      TEXT NOT NULL
);
CREATE TABLE part_sentences (                     -- what a part with a name from code claims, see 4.6
  statement_id    TEXT PRIMARY KEY REFERENCES statements(id),
  text            TEXT NOT NULL,
  based_on_json   TEXT NOT NULL,                  -- statement version IDs used
  state           TEXT NOT NULL CHECK (state IN ('ai_checked','out_of_date','withdrawn')),
  model           TEXT NOT NULL,
  prompt_version  TEXT NOT NULL,
  created_at      TEXT NOT NULL
);
CREATE TABLE news (                               -- the last news on a well-known question, see 6.5
  problem_id      TEXT PRIMARY KEY REFERENCES problems(id),
  dated           TEXT NOT NULL,
  text            TEXT NOT NULL,
  source_title    TEXT NOT NULL,
  source_url      TEXT NOT NULL,
  created_at      TEXT NOT NULL
);
CREATE TABLE guesses (                            -- a value that no source of ours gives, see 6.5
  problem_id      TEXT NOT NULL REFERENCES problems(id),
  kind            TEXT NOT NULL CHECK (kind IN ('settled_year')),
  best            INTEGER NOT NULL,
  earliest        INTEGER NOT NULL,
  latest          INTEGER NOT NULL,
  confidence      INTEGER NOT NULL,               -- in percent, measured per kind of evidence
  evidence        TEXT NOT NULL CHECK (evidence IN ('two_sources','stated','paper_date','unconfirmed','hint','memory')),
  quotes_json     TEXT NOT NULL,                  -- the passages found word for word, with their links
  model           TEXT NOT NULL,
  prompt_version  TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  PRIMARY KEY (problem_id, kind)
);
CREATE TABLE corrections (
  id              TEXT PRIMARY KEY,
  subject_ref     TEXT NOT NULL,
  what_was_wrong  TEXT NOT NULL,
  what_changed    TEXT NOT NULL,
  reported_url    TEXT,
  corrected_at    TEXT NOT NULL
);

-- D: rebuilt each run. discrepancies.first_seen is carried forward from the last run
CREATE TABLE discrepancies (
  id              TEXT PRIMARY KEY,               -- hash of statement, type, sources
  statement_id    TEXT NOT NULL REFERENCES statements(id),
  type            TEXT NOT NULL,
  left_position   TEXT REFERENCES positions(id),
  right_ref       TEXT NOT NULL,                  -- position or claim ID
  first_seen      TEXT NOT NULL,
  closed_at       TEXT,
  rule_version    INTEGER NOT NULL
);
CREATE TABLE statement_status (
  statement_id    TEXT PRIMARY KEY REFERENCES statements(id),
  headline_rule   TEXT NOT NULL,
  headline_text   TEXT NOT NULL,
  best_claim_id   TEXT REFERENCES claims(id),
  vector_json     TEXT NOT NULL,                  -- nine cells with value, actors, dates
  rule_version    INTEGER NOT NULL
);
CREATE TABLE changes (
  id              TEXT PRIMARY KEY,
  statement_id    TEXT NOT NULL REFERENCES statements(id),
  at              TEXT NOT NULL,
  kind            TEXT NOT NULL,                  -- 'headline','assertion','position','discrepancy','correction'
  before_text     TEXT,
  after_text      TEXT NOT NULL,
  source_url      TEXT NOT NULL
);

CREATE INDEX ix_srv_record    ON source_record_versions(source_record_id, observed_at);
CREATE INDEX ix_stmt_problem  ON statements(problem_id, sort);
CREATE INDEX ix_sv_statement  ON statement_versions(statement_id, kind);
CREATE INDEX ix_sv_lean       ON statement_versions(lean_name);
CREATE INDEX ix_sv_hash       ON statement_versions(norm_hash);
CREATE INDEX ix_alias_norm    ON aliases(norm);
CREATE INDEX ix_cs_version    ON claim_statements(statement_version_id);
CREATE INDEX ix_ev_claim      ON evidence(claim_id);
CREATE INDEX ix_ev_external   ON evidence(external_id);
CREATE INDEX ix_as_claim      ON assertions(claim_id, dimension, observed_at);
CREATE INDEX ix_pos_statement ON positions(statement_id, source_id, observed_at);
CREATE INDEX ix_rel_to        ON relations(to_statement, kind);
CREATE INDEX ix_dis_open      ON discrepancies(closed_at, type);
CREATE INDEX ix_chg_at        ON changes(at);
```

`dimension`, `positions.value` and `claim_statements.effect` have no CHECK constraint, so that a new field needs no migration. Positions and effects are validated against `packages/core/src/vocab/<tier>.ts`. In `vocab/empirical.ts` and `vocab/computational.ts` the effects are `reports`, `repeats` and `reruns`. Dimensions are validated against `packages/core/src/dimensions.ts`, which lists each dimension's values, order, labels and the tiers it applies to.

**Assertion ID.** SHA-256 of the JSON array `[claim_id, statement_version_id, dimension, value, actor_id, source_url, asserted_at]`, first 16 hex digits. `observed_at` is left out, so seeing the same fact twice changes nothing. That is what makes a run idempotent. Position IDs hash `[statement_id, source_id, value, asserted_at, derived_version]` in the same way, plus a counter that goes up when a source returns to an earlier value.

## 4. Architecture

### 4.1 Overview

```mermaid
flowchart LR
  S[Sources] -->|fetch| R2[(R2 raw snapshots)]
  S -->|parse| REC[Source records]
  CUR[Curation files] --> REC
  REC -->|resolve and assert| DATA[(Data repository, NDJSON)]
  DATA -->|build| DB[(SQLite file)]
  DB -->|headlines, disagreements| DB
  DB -->|pre-render| SITE[Pages and search index]
  DB -->|shard| JSON[JSON shards]
  SITE --> W[Cloudflare Worker with static assets]
  JSON --> W
  DB --> DL[Bulk download on R2]
```

One run, in order: `fetch`, `parse`, `resolve`, `claims`, `build-db`, `derive`, `check`, `commit`, `build-site`, `deploy`. Every step reads files and writes files, so any step can be run alone on a laptop.

#### Three horizons and the seams between them

| | MVP | Growth | Federation |
| --- | --- | --- | --- |
| Data | About 80,000 source records, 2,500 problems | Millions of claims, several fields | Many registries writing |
| Writers | One pipeline | Pipeline and authenticated users | Signed feeds from partners |
| Record | NDJSON in git | D1, with NDJSON export | D1 plus a public append-only log |
| Seam to the next stage | `Repository` interface and content-hashed assertions | Assertion format as a public schema | None needed |

The assertion is the seam that matters. It is self-contained, content-addressed and attributed, so it can come from a file, a form or another registry without changing meaning.

### 4.2 Ingestion: the adapter platform

Sources are read by **adapters**. They are a core part of the product, not setup work, because the plan is to go from six sources to dozens. The kit does everything that is the same for every source, so an adapter holds only what is different. See [ADR 0012](decisions/0012-adapter-platform.md).

#### What an adapter is

A folder in `packages/adapters/<id>/` with three things: `manifest.ts`, `index.ts` with the two functions `parse` and `emit`, and `fixtures/`. The types are in `packages/adapter-kit/src/types.ts`. In short:

```ts
export interface Adapter {
  readonly manifest: SourceManifest;    // see below
  readonly parserVersion: string;       // bump on any change to parse or emit

  /** Cheap check. Return the upstream version, or null if it cannot tell. Supplied by the kit for each kind. */
  probe(context: FetchContext): Promise<string | null>;

  /** Yields raw items. Supplied by the kit for each kind. Override only for odd APIs. */
  fetch(context: FetchContext): AsyncIterable<RawItem>;

  /** Pure. No network, no clock. */
  parse(item: RawItem): ParsedRecord[];

  /** Pure. Turns a saved record into facts, without deciding identity: statements,
   *  positions, prizes, claims, evidence, assertions, and refs for identity resolution. */
  emit(record: StoredRecord): Facts;

  /** The values whose field names and types are watched for drift. */
  shapeOf(item: RawItem): unknown[];

  /** Limits outside which a run is held instead of published. */
  readonly guards: { minRecords: number; maxChangePct: number; maxGonePct: number };
}
```

`emit` sees only what was saved, so facts can be rebuilt from the data repository alone, without fetching anything.

The manifest is data, checked with Zod:

```ts
export const manifest = defineManifest({
  id: 'left-to-solve',
  name: 'Left to Solve',
  homeUrl: 'https://lefttosolve.com',
  role: 'registry',                     // what its word is worth: `sources.kind`
  kind: 'json-api',                     // see the table of kinds: `sources.adapter_kind`
  state: 'live',                        // see the life of an adapter
  mode: 'sweep',                        // 'sweep' reads everything, 'lookup' asks only about records we hold
  api: { baseUrl: 'https://lefttosolve.com', path: '/api/problems', paging: { style: 'offset', itemsKey: 'items', totalKey: 'total', pageSize: 200 } },
  cadence: 'daily',                     // 'every-run' | 'daily' | 'weekly' | 'monthly'
  minIntervalMs: 3000,
  staleAfterHours: 48,
  upstream: 'formal-conjectures',       // lineage, or null
  tiers: ['formal'],
  license: { spdx: null, note: 'No license stated. Facts and links only', checkedAt: '2026-12-23' },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-23' },
  attribution: 'Left to Solve',
  stores: ['title', 'kind', 'solved', 'claimed', 'collection', 'subjects', 'prize'], // fields we may keep. Anything else is dropped before saving
});
```

`stores` is enforced by the kit. A field that is not listed never reaches the data repository, which is how source licenses are respected by construction. An unknown status word is an error that holds the run. It is never guessed.

#### Kinds

| Kind | The kit supplies | Used at launch by | Later examples |
| --- | --- | --- | --- |
| `git` | Clone, commit as version, changed files | Formal Conjectures, Erdős, openai/math | Retraction Watch data |
| `json-api` | Paging, ETag, back-off, incremental reads | Left to Solve, Palomar, Crescent | Crossref, OpenAlex, Particle Data Group |
| `file` | Local or downloaded CSV, JSON and YAML, checksum as version | `curated` | FORRT on Zenodo, Epoch AI |
| `tap` | Astronomy's standard table queries | None | NASA Exoplanet Archive |
| `feed` | OAI-PMH with a cursor, RSS, or the sitemap of a website. Read by `pnpm discover`, not by an adapter | arXiv, nine websites | Society journals |
| `html` | One polite fetch per page, text only | None | Sites with permission and no data format |

`git`, `json-api` and `file` are built for the MVP, and `feed` since 2026-12-24. The others are built with the first source that needs one. `html` is the last resort. If a model extracts from such a page, the rules in 4.3 apply.

**Sweep or lookup.** A sweep reads a whole source. A lookup sends only the identifiers we already hold, such as DOIs, in batches. Very large sources must use lookup. ClinicalTrials.gov had 603,967 studies in September 2026, and copying them all would add cost and no value.

#### Life of an adapter

| State | Meaning | Moves on when |
| --- | --- | --- |
| `candidate` | A scorecard exists, no code | It scores 7 or more of 10, and the license and access checks pass |
| `shadow` | Runs on schedule. Output is stored apart and shown only in a report | Promotion rules below are met **and** the owner approves the pull request |
| `live` | Publishes | A guard trips twice in a row, or data is stale |
| `degraded` | Last good data stays up with its date. A repair is proposed | A repair passes, or 30 days pass |
| `retired` | Never fetched. History stays, and positions leave the disagreement index | Only by a new pull request |
| `hidden` | As retired, and nothing from it is displayed. Used when a source asks us to stop | Only by a new pull request |

**Promotion from shadow** needs all of these: seven days of runs without an error; a second run with no upstream change writes nothing; no unknown status words; 50 random records checked against the source by an agent, with every mismatch explained; and no false match in its golden pairs.

**Scorecard for candidates**, two points each: stable record IDs; explicit status words; a machine format; updated within a year; independent of sources we already have. Two checks are pass or fail and are never outvoted: terms and `robots.txt` allow automated reading, and the license lets us keep facts and links.

The first three sources (Formal Conjectures, Erdős, Left to Solve) start `live`, because the site is not public yet and their counts were checked against the audit. Seven clean days are required of them before the announcement instead.

#### Adding one

1. `pnpm adapter:new <id> --kind json-api` writes the folder, a manifest with blanks, and tests that fail.
2. An agent fills in the manifest, records 20 or more real responses as fixtures, and writes `parse` and `emit`.
3. `pnpm adapter:check <id>` runs the contract tests. `pnpm ingest <id> --dry-run` prints what would change.
4. The pull request carries the scorecard, the dry-run report and the audit paragraph. Merging puts the adapter in `shadow`.
5. After seven days a second pull request, opened by the pipeline with the promotion report, sets it `live`.

*Estimate:* half a session for a clean data file or API, one to two sessions for an awkward one. The owner reads two short pull requests per source.

#### When a source changes

Each run compares the shape of the responses with the last good run: field names, types, status words and counts. A difference is **drift**.

- Added fields are logged. Nothing stops.
- Missing fields, changed types or new status words hold the run and open one issue containing the difference.
- From platform step A, that issue starts an agent that updates the fixtures and parser and opens a pull request. It cannot merge, and it cannot loosen a guard. It gets three attempts a month per source, inside the model spend cap in 5.9.

Response text is untrusted input. The repair agent has no secrets and no network beyond the saved samples, so instructions hidden in a source's data have nothing to reach.

#### Finding new sources

`pnpm scout` runs with every pipeline run and searches once in 30 days. Built 2026-12-24.

1. It takes the GitHub repositories that our own records link to at least three times, and the results of eight searches: five for mathematics, one each for physics, computer science and repeat studies. Forks, archived repositories, those without a change for a year and those we read already are left out.
2. A model reads the description, the file names and the start of the README of at most 20 new ones, and fills in the scorecard. Each repository is judged once a year at most.
3. The next run writes the best five into one issue labeled `new-source` in the data repository, which closes the issue of the month before. A repository is proposed when it covers many problems and scores 7 or more. A month without one opens no issue.

It costs about 20 cents a month, inside the limit for reading in 4.12. It never adds a source, writes code or contacts anyone, and the issue needs no answer. Websites outside GitHub, reader reports and data portals such as Zenodo are not searched yet.

#### Running them

| Topic | MVP | Extension path | Trigger |
| --- | --- | --- | --- |
| Scheduling | GitHub Actions at 05:17, 11:17, 17:17 and 23:17 UTC, all due adapters in one job | A matrix with one job per adapter, then Cloudflare Workflows | A run takes over 60 minutes, or a source needs hourly data |
| Idempotency | Content hashes. A second run with no upstream change touches only the run log (`records/runs/`) and the pipeline's memory (`state/`) | Same | None |
| Backfill | `pnpm ingest --force`, and `pnpm replay` from snapshots | Parallel by source | More than 1 million records |
| Snapshots | R2, see 3.4 | Same | None |

**Failure handling.**

- Sources run separately. If one fails, the others publish, and the failed one keeps its last data with a visible "last checked" date.
- Retry network errors three times, waiting 5, 30 and 120 seconds. Obey `Retry-After`. HTTP 409 from Palomar restarts the walk, twice at most.
- **Guards.** If a source returns fewer records than `minRecords`, or more than `maxChangePct` of statuses change (5% to 20%, by source), the run is `held`: nothing publishes from it and an issue opens. This stops a format change from rewriting hundreds of statuses. Ten changes are always allowed, so a small source is not held for one. When a person has looked and the change is real, `pnpm ingest --accept <id>` publishes it. Until then a held source is read once a day at most. A source that needs more than 30 minutes fails, so the others get their turn.
- A record missing from a full sweep is marked `gone_at` after two sweeps in a row. Its history stays.
- The client identifies itself as `whatssettled-bot` with the site address, and sends no personal contact details.

### 4.3 Claim extraction

| | MVP | Extension path | Trigger |
| --- | --- | --- | --- |
| Structured sources | Parsers | Same | |
| openai/math | Deterministic parser for families, manuscripts, comparator theorems and withdrawals. One claim for each comparator challenge and each manuscript, because one family often proves several results. `not_shown` is taken from the Lean scope file and curated for featured problems only | A model reads each scope file and proposes claims | Platform step A |
| Papers and web pages | Curated by hand, capped at 100. New arXiv papers are found and read as leads, see 4.12 | A model extracts atomic claims from whole papers | 10 or more requests for missing papers |

**Extraction contract for later.** The model returns `{statement_quote, statement_location, effect, scope_limits, confidence}` for each claim. The quote must be found verbatim in the document, or the item is rejected. A second pass tries to refute it. Survivors are stored with `method = extracted_by_model`, and **cannot raise a level above 1** until a deterministic rule or a person links them.

### 4.4 Storage and queries

[ADR 0001](decisions/0001-data-store.md) has the decision matrix. The queries we need:

| Query | How it is served |
| --- | --- |
| Problem page: parts, claims, evidence, assertions, positions | Indexed joins from `problem_id`, run at build time |
| Resolve any foreign ID | `aliases.norm`, exported as shards keyed by hash |
| Neighbours of a statement | `relations`, one hop |
| What follows if this is true | Recursive query over `implies` and `equivalent`, depth limit 5 |
| Who copies whom | `sources.upstream_id`, `positions.derived_from_position` |
| All open disagreements | `discrepancies` where `closed_at` is null |
| State on a past date | `observed_at <= ?` on assertions and positions |

None needs more than five hops or a graph algorithm, so a graph store is not justified. **Trigger to reconsider:** a product feature that needs path-finding over more than 1 million edges.

### 4.5 Serving

| Surface | Rendering | Cache |
| --- | --- | --- |
| Home, browse, disagreements, methodology, sources, the first 1,000 problems | Pre-rendered | `max-age=0, must-revalidate` with ETag. Hashed CSS, JS and fonts for one year |
| Every other problem page | Worker, on demand, from the same component ([ADR 0015](decisions/0015-pages-on-demand.md)) | The same for readers. One day at each Cloudflare location, for one build |
| Search and filters | Files of the catalog, read by the browser ([ADR 0014](decisions/0014-catalog-files.md)) | One year. The folder is named after its content |
| `/api/v1/*` | Worker, except `openapi.json`, which is a file | `public, max-age=300`, ETag from the build ID |
| `/mcp` | Worker, for AI agents ([ADR 0017](decisions/0017-agent-endpoint.md)) | None |
| `/p/P7`, old slugs, merged IDs | Worker, 301 | `max-age=3600` |
| Bulk files, `/downloads/*` | Worker, from the R2 bucket `whatssettled-downloads` | One hour for `latest`, one year for dated files |

#### API

Base: `https://whatssettled.com/api/v1`. JSON only, CORS open, no key.

| Endpoint | Returns |
| --- | --- |
| `GET /status?ref={ref}` | Status for one identifier. The agent check |
| `GET /problems/{id}` | A problem with statements, claims, positions |
| `GET /problems/{id}/badge.svg` | Its short status as a picture, for other sites. The one answer that is not JSON |
| `GET /statements/{id}` | One statement with its full vector and provenance |
| `GET /claims/{id}` | One claim with evidence and assertions |
| `GET /problems?field=&headline=&cursor=` | List |
| `GET /discrepancies?type=&source=&cursor=` | List |
| `GET /changes?since=&cursor=` | Status changes, newest first |
| `GET /fields` | Every domain, field and subject: ID, one line on what it covers, counts of open and settled problems, and its sources. Made from the same tables as the pages |
| `GET /sources` | Sources, last run, license |
| `GET /openapi.json` | Schema |

`ref` accepts our IDs, Lean names, `erdos:124`, `palomar:PALOMAR-...`, `lts:{id}`, `oeis:A000045`, `crescent:ci-0002`, `openai-math:386`, or the URL of any of them.

```json
{
  "ref": "WeierstrassCurve.Affine.Rat.weakBSD",
  "field": "mathematics/number-theory",
  "tier": "formal",
  "match": { "statement": "S21", "problem": "P7", "scope": "statement", "rule": "lean_name" },
  "headline": { "rule": "H6", "text": "A proof is claimed and independently computer-checked. No named expert review yet." },
  "vector": {
    "claimed": { "value": "asserted", "actors": ["openai"], "by_claimant_only": true, "asserted_at": "2026-12-19" },
    "machine_checked": { "value": "passed", "actors": ["andrew-sutherland"], "by_claimant_only": false, "asserted_at": "2026-12-20" },
    "replicated": { "value": "passed", "actors": ["andrew-sutherland"], "by_claimant_only": false, "asserted_at": "2026-12-20" },
    "human_reviewed": null
  },
  "positions": [
    { "source": "formal-conjectures", "value": "open", "independent": true },
    { "source": "left-to-solve", "value": "open", "independent": false, "derived_from": "formal-conjectures" }
  ],
  "discrepancies": ["evidence_ahead"],
  "other_statements": [],
  "advice": "Do not treat as untouched. A checked proof claim exists.",
  "url": "https://whatssettled.com/p/P7-birch-swinnerton-dyer#S21",
  "data_as_of": "2026-12-23T17:17:00Z",
  "license": "CC-BY-4.0"
}
```

The example shows real facts from the [audit](data-source-audit.md#seed-cases). The IDs are illustrative, and some fields are left out. `/api/v1/openapi.json` has all of them.

- **One statement or several.** A name, a number or a problem ID can cover statements with different status, such as the weak and the strong form of BSD. `match.scope` then says `problem`. If their headlines differ, `headline` is null and the caller has to read `other_statements`. One headline for all of them would be wrong about some.
- **Every claim.** `vector` is about the claim with the strongest evidence. `claims` lists all of them for the statements asked about, with who made them, the checks, partial reviews and known limits. Without it, a caller would credit one claimant and miss the rest.
- **No false agreement.** When `headline` is null, `positions` is null too and each entry of `other_statements` has its own. `discrepancies` then covers all statements asked about. An empty list would read as "the sources agree".
- **Several problems.** If an identifier can mean more than one problem, the reply is 409 with `candidates`. It never picks one.
- **Case and punctuation.** Names ignore both. Lean names and source entries have to match in full, because `foo` and `foo'` are different theorems.

- **Not found** returns 404 with `"advice": "Not in this index. That is not evidence that the problem is open."`
- **A record we hold but have not matched** returns 200 with `match.statement: null` and the source's own position.
- **Advice** is one of a few fixed sentences, chosen by headline rule. Statements with the same rule get its sentence even if a detail of their headlines differs. It never says "safe to work on".
- **Versioning.** Additive changes only within `v1`. A breaking change becomes `v2`, and `v1` runs for 12 more months.
- **Pagination.** An opaque `cursor`, 50 per page, 200 at most. A page can hold fewer when a filter is rare, so only a null cursor means the end. The cursor holds the build ID. If data has moved on, the reply is 409 and the client restarts.
- **Errors** use RFC 9457 problem details.
- **Rate limits.** 20 requests per 10 seconds per IP address on `/api/*`, counted at each Cloudflare location by the Worker's [rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/). It is set in `wrangler.jsonc`, so it is reviewed, tested and works on `workers.dev`. Over the limit returns 429. Bulk users are pointed to the download. If abuse ever costs money, add the [rate limiting rule](https://developers.cloudflare.com/waf/rate-limiting-rules/) of the free plan, which stops requests before they reach the Worker.
- **Packs.** Problems and identifiers are in compressed packs, chosen by a hash of the key ([ADR 0015](decisions/0015-pages-on-demand.md)). A lookup reads two files, or three for the address of an entry we have not matched. Lists are cut into files of 500 entries, with a bitmap for each filter value. `/changes` holds the newest 5,000.
- **Writes, later.** `POST /api/v2/assertions` with a signed body. Actors register a public key. Nothing in v1 assumes anonymity.

#### Bulk download

Per build: `whatssettled.sqlite.gz`, one `.ndjson.gz` per table, and `index.json` holding ID, title, aliases and headline for every problem. A manifest gives the size, checksum and date of each, and a license file and credits go with them. They are at `/downloads/latest/`. The first set of each month is kept at `/downloads/{yyyy-mm}/`. A Worker path replaces the planned `data.whatssettled.com`: it needs no DNS record and works before launch. The files have a bucket of their own, so a mistake there cannot expose the raw responses, which some sources do not let us republish. A file over 250 MB comes in parts, `.part1` and so on, to be joined in order.

### 4.6 Plain-language pipeline

**Stages:** `select`, `pack`, `draft`, `check`, `publish`.

1. **Select.** Featured problems, then the well-known ones listed in `curation/well-known.yaml`, then problems with an open disagreement, then those with prizes or a Wikipedia article, up to 200. The limit in the code started at 26 and is 126 since 2026-12-24. Outside mathematics, only the problems listed in `curation/well-known-fields.yaml` get a text, up to a limit of their own, and never those that follow the rules for medicine.
2. **Pack.** Build the source pack: the formal statements, the file they come from, labels of all parts, and up to five reference extracts. References are Wikipedia articles and arXiv abstracts (read through DataCite), taken from the links our sources give or from `curation/references.yaml`. Problems of other fields have no formal statement. Their pack holds the question in the words of its source, or its title, with the facts that the page shows, and the articles named in `curation/well-known-fields.yaml`. All texts are input only and never republished, so what is stored is the pack's hash and each text's address, revision and hash, not the text.
3. **Draft.** `claude-opus-5-6`, Batch API, structured output, effort `medium`. Output is the section schema below. Every factual sentence names a source in the pack. Other fields have prompts of their own (`field-draft.md` and `field-check.md`): they allow ideas side by side and findings with a year, and still nothing that says whether the question is answered or which idea leads.
4. **Check.** A second request sees only the draft, the pack and the formal statement. It returns a list of problems by type: wrong statement, unsupported fact, overclaim, status leak, invented application, unclear question, reading level. An unclear question is a one-line question that needs more than school mathematics, because that line decides the ten-second test (section 6.6). Any item of a type other than reading level blocks publication; reading level is measured in code instead. The rules that code can check, such as length, citations, banned words and status words, run before this request, so a draft that breaks one is not paid for twice. Two automatic redrafts, then the item is dropped and the page shows no explanation. It is tried again only when a statement or the prompt changes. The pack says whether a `¬` in front of a statement only records an answer. The text then asks for what follows it, so that it fits the "proved" or "disproved" beside it.
5. **Publish** as `ai_checked`, or `human_reviewed` once a named person has read it. The state stays in the data. A page shows no note about it (owner's decision, 2026-12-24): About says once that a model writes these texts, no page may suggest that a person wrote or read one, and every page has "Report an error".

Handle `refusal` and `schema_enforcement_failed` stop reasons as "no draft", and retry once.

```ts
type Explanation = {
  one_line: Cited;            // aim for 20 words, max 25, a question
  exact_statement?: Cited[];  // 40 to 200 words with formulas, only where the page has none
  what_is_asked: Cited[];     // 80 to 150 words
  why_it_matters: Cited[];    // 60 to 120 words
  real_world: {
    kind: "direct" | "indirect" | "none_known";
    text: Cited[];            // 40 to 100 words
  };
  parts: { statement_id: string; plain: Cited }[];   // one sentence each
  terms: { term: string; meaning: string }[];        // at most 6
};
type Cited = { text: string; cites: string[] };      // cites are pack entry IDs
```

**Exact statement in our own words** (2026-12-28, asked for by the owner). Some lists state a question exactly, and no license lets us copy that. For those the model also writes `exact_statement`: the full question with every definition, condition and formula, for a reader who knows the field. It starts with the science lists of Left to Solve, about 650 problems. The model reads the list's page once, and it is never stored. The check compares each formula and condition with that page. Code turns down a draft that repeats more than 14 words in a row, formulas aside. Reading level and sentence length do not count for this field, because the plain text above it covers the same question. Prompts: `posed-draft.md` and `posed-check.md`, added to those of other fields. Since 2026-12-29 the same goes for the problems marked `exact` in `curation/best-questions.yaml`: theorems and MathOverflow questions of which we hold only the name, and formal statements that nobody put into words. Prompts: `exact-draft.md` and `exact-check.md`.

There is **no field for status**. "What is still open" on the page is rendered from headlines, using `parts[].plain` as the wording.

**Quality bar.** All must hold:

- Every fact is cited, and every citation resolves.
- Flesch-Kincaid grade of 10 or lower, names and terms excluded.
- `real_world.kind = none_known` whenever the pack has no source for an application.
- No banned words (section 6.7).
- The owner reads all featured explanations before launch.

**Cost per problem.** Batch prices are $2 per million input tokens and $10 per million output tokens, half the standard $4 and $20, confirmed for Opus 5.6 on the [pricing page](https://platform.claude.com/docs/en/about-claude/pricing) on 2026-12-24. The table is the *estimate* made before the first run. Measured on the first 25: **$0.15 per published text**, $3.73 in all, including one text given up on and one rewritten. Of the 26 versions published, 20 needed at least one redraft.

| Step | Input | Output | Cost |
| --- | --- | --- | --- |
| Draft | 14,000 | 5,000 | $0.078 |
| Check | 16,000 | 4,000 | $0.072 |
| Redraft allowance, 10% | | | $0.015 |
| **Total** | | | **about $0.17** |

So 200 problems cost about **$30**, once. Redoing 10 a month costs about $1.50. The round of 100 has $15 outside that cap, and the round of about 150 in other fields has $23. The long list of about 1,000 more, in every field but medicine, had $133 on the extra key, and got more on 2026-12-27: `curation/well-known-more.yaml`. Every week a run explains new problems that have a Wikipedia article of their own, and newly settled ones, for at most $20 a week. Hard limits for each job and each key are in code: [Scheduled jobs](../scheduled-jobs.md). The code reserves the most a batch can cost before sending it, and replaces that with the real cost afterwards.

**One-line questions.** Most problems have a number for a name, and will not have an explanation soon. Each of them gets one plain question, which lists, search and the top of its page show. A model writes it from the formal wording and the file around it, or from a source's own English wording in fields without formal ones. The prompt asks for 25 words at most, and code turns down more than 30. Code checks the other rules too, and a second request checks the question against the statement. The third failure drops it. It never says anything about status, and is written again when the statement changes. "Yes" always means that the statement holds, because the page may say "proved" or "disproved" next to it. A leading `¬` is left out where it only records an answer, which is where a source counts as saying "disproved". An explanation's `one_line` replaces it. Only mathematics gets them, without the pages that lists asked for (rule A9), until the cost of others is approved. Three lists have that approval: `qiqcop`, `open-quantum` and `topp` share $12, once, outside the monthly cap. Settled problems that a list knows only by name have $50, once: those of `thousand-theorems`, `solved-conjectures`, `solved-physics` and `discarded-theories`. For these the model reads the Wikipedia article instead of a statement, and only the address of the article is on record. A change of the article does not cause a new question. There is one row per problem, in `questions`, and new problems get theirs in the next daily run. Any other problem whose wording no source lets us show gets none, and neither does one known only by the title of a paper: we do not write from memory.

**Problems a computer could settle.** The list "Good for AI" also needs open problems of mathematics that nobody wrote in Lean. A model finds them, with $25 of its own, once. A cheap reader turns away the plain cases. The rest are read twice by a better model, separately, and both must name either a finite calculation that gives the full answer, or one finite object that would settle the problem and that a program could check completely. One in 25 of those turned away is read all the same, to measure what the cheap reader misses. The result is one row per problem in `computer_checks`. No page shows its text. It goes out of date with the statement. Lists of test cases (`miplib`, `minlplib`, `salesman-tours`, `scheduling-benchmarks`) are on the list by rule, without a model.

**The answer to a settled question.** An explanation never says how a question came out. On a page whose main statements all count as settled, a separate text under the status does, in 80 words at most. A model writes it from the same texts as the explanation and quotes the passages it rests on. Code looks for each quote in the text, word for word. A second request then checks the answer against the text around the quotes. The third failure drops it, and so does a pack that does not give the answer. It is one row per problem in `outcomes`. The page shows it only while the statements still count as settled, and only beside the version of the explanation whose question it answers. The first thousand cost $36, and new ones share the $20 a week of new problems. Medicine gets none.

**A sentence for a part.** Parts of a problem in Lean have names from code. Where no explanation describes a part, a model writes one sentence that says what it claims, for up to eight parts of a problem at a time, from their statements and the file around them. A second request checks each one against its statement. A part that fails is written again alone, and the third failure drops it. The page shows the sentence instead of the name. It is one row per statement in `part_sentences`, paid for once with $43.

**When text becomes out of date.** If a statement version in `based_on_json` changes its hash, the text is marked `out_of_date`, labeled, and redrafted in the next batch.

| Beyond | How | Trigger |
| --- | --- | --- |
| 200 problems | Same pipeline. 2,500 would cost about $425 | Launch set holds under 2% reported errors for 60 days |
| Mathematics | A prompt and rubric per field, and the reader from the entry gate in 4.11 | Field phase 2 |
| English | `language` column and `/es/` routes, translated from the checked English version | A volunteer reviewer for that language |

### 4.7 Verification and review, designed for later

Nothing here is built in the MVP. The interfaces are fixed now so the data model allows them.

```ts
interface Verifier {
  id: string; version: string;
  tier: "formal" | "computational" | "empirical" | "interpretive";
  accepts(e: Evidence): boolean;
  verify(e: Evidence, s: StatementVersion): Promise<{
    dimension: string; value: string;
    log_url: string; environment: Record<string, string>;
  }>;
}
interface ReviewRequest {
  claim_id: string; statement_version_id: string;
  scope: "statement_fidelity" | "proof" | "novelty" | "computation";
  route: "agent" | "human" | "both";
  conflicts: string[];            // actor IDs that may not review
}
```

- **Machine checks.** A sandboxed job runs Comparator and at least two kernels, and writes an assertion with its log. Triggered when three or more visitors a month ask for a check no one has run.
- **Adversarial agent review.** Two agents from different model families, one told to break the claim. A finding must point at a line or a step. Output is `agent_reviewed` and never more.
- **Human adjudication.** Only disagreements between agents, or claims on featured problems, reach a person. The reviewer is named, states a scope, and declares conflicts.
- **Reputation.** Computed per actor, field and scope from how their past assertions held up. It is displayed as a record ("12 reviews, 1 later overturned") and never as a score, and never changes a headline.

### 4.8 Extensibility, walked through

| Adding | What changes | What does not |
| --- | --- | --- |
| **A field** in a tier we already have | Rows in `fields`, at least one adapter, a golden set, the entry gate in 4.11 | Schema, rules, API shape, page types |
| **The first field of a tier** | Also `packages/core/src/vocab/<tier>.ts` and a headline rule table | Schema, API shape, page types |
| **A source** | One adapter folder made with `pnpm adapter:new`, and a paragraph in the audit | Resolution rules, status model, UI |
| **A verification method** | An actor of kind `tool`, a `method_detail` value, maybe a `Verifier` | Dimensions, headline rules, unless it is a new *kind* of evidence |
| **A status dimension** | An entry in `dimensions.ts`, an icon label, a headline rule if it should affect wording | Tables, old assertions, API version (additive) |
| **A language** | Explanation rows, a UI string file, `/xx/` routes | Statements, status, IDs |

**Walk-through 1, a field: computational biology benchmarks.**

1. Add `fields` row `biology/protein-structure`, tier `computational`.
2. In `dimensions.ts`, `formalized` and `machine_checked` have `tiers: ["formal"]`, so they disappear for this field. `replicated` applies to all tiers and is labeled "Re-run by someone else".
3. A statement version has `kind = natural` and `language = en`. Its context holds the dataset version and metric in place of a toolchain.
4. The headline rules for the tier are a second table in `headline.ts`. Levels 3 and 4 become "code public" and "re-run by others".
5. Pages, API and disagreement rules run unchanged.

**Walk-through 2, a source: Mathfell.**

1. Run `pnpm adapter:new mathfell --kind json-api`. Fill in the manifest: license CC BY 4.0, kind `index`, no upstream, stale after 7 days.
2. `fetch` reads `claims.json`. `parse` returns one record per entry.
3. `emit` maps `lean` to `machine_checked: passed`, `disputed` to `refuted: disputed`, `reviewed` to `human_reviewed`, but only where the entry names the reviewer.
4. References to arXiv and openai/math families match by rule A6. The rest go to scoring.
5. Record 20 real entries as fixtures, run `pnpm ingest mathfell --dry-run`, and read the printed diff.
6. Merge it. It runs in `shadow` for seven days, and goes `live` when the promotion report is approved.

**Walk-through 3, a verification method: a new independent Lean kernel.**

1. Add an actor `nanoda`, kind `tool`, with its operator.
2. The checker's log becomes `evidence` of kind `checker_log`.
3. Write `machine_checked: passed` with `method = ran_checker` and `method_detail = nanoda 0.4`.
4. If the person who ran it is not a claimant, the level rises to 4 by the existing rule.
5. No schema, UI or API change. The expert view lists one more row.

### 4.9 Failure modes

| Failure | Effect | Mitigation |
| --- | --- | --- |
| A source disappears | Its positions stop moving | Snapshots keep the history. The page says "not reachable since". After 30 days its positions leave the disagreement index |
| A source changes its terms or asks us to stop | Data may have to go | Setting `state` to `hidden` removes it from display in one commit. IDs keep working. Only facts and links were stored |
| Wrong match | Status shown on the wrong problem. **The worst error** | Only named rules accept. A 200-case regression set. Undoing a match is one line, logged in `corrections` |
| Mis-stated formalization | A true proof of the wrong thing | Fidelity claims, and versioned statements |
| A parser breaks quietly | Mass wrong statuses | Drift detection and guards hold the run. Fixtures from real responses |
| Many adapters break at once | Repairs eat the owner's time | Broken ones go `degraded` and keep dated data. No new adapter while two or more are degraded |
| A source's text tries to instruct the repair agent | Bad code proposed | The agent has no secrets or network, and cannot merge |
| A field's status words are misread by outsiders to it | Wrong headline for a whole field | The entry gate needs a reader from the field and 100 golden pairs |
| An author objects to "repeats did not find it" | Pressure, and possible unfairness | The headline states what is on record, and the objection is shown as a record of its own |
| A lab does not cooperate, or objects | Pressure to change entries | We record public claims with links. Corrections need evidence |
| A lab rewrites its repository history | Broken links | Links carry commit hashes. Snapshots hold what we saw |
| Spam and gaming, once submissions open | False claims look official | Unverified submissions stay at level 1 and out of lists. See 7.5 |
| Explanation states something false | Reader misled | Cited sentences, second pass, label, one-click report, withdrawn within a day |
| A paper is misread as settling a problem | A false hope on a page | It never leaves the open column. Two readers must agree, the quote must be in the paper, and the page says that it does not count as evidence |
| Cost runs away | Unwanted bill | No metered service without a cap. See 5.9 |
| The owner is away for a month | Queue grows | Queue is capped. Everything else runs by itself |

### 4.10 Observability

| What | How |
| --- | --- |
| Run log | One JSON line per step in the Actions log, and a row in `runs` |
| Alerts | A GitHub issue labeled `alert`, one per cause, closed automatically on recovery. GitHub emails the owner |
| Alert when | No successful run for 36 hours. A run is held. A source is past `stale_after_h`. Site or API check fails. A spending limit is reached |
| Site errors | Workers Logs. No Sentry in the MVP. Add it with the first write path |
| Uptime | A scheduled workflow every six hours requests the home page, one problem page and one API call |

**Data-quality metrics**, computed each run and stored: automatic match rate per source, queue length and oldest item, open disagreements by type, median age of position data per source, share of statuses with a source date, explanations by state, corrections in the last 90 days.

**Public status page: yes**, at `/sources`, generated from `runs`. It shows each source's health, last successful check, schedule, last new data, record count, how many of its records are on our pages, and the fields it speaks about. A source is green (up to date) while its last check went well and its last good check is newer than its own `stale_after_h`, yellow (delayed) when the last check failed or was held but the last good one is still within that limit, and red (out of date) past the limit or when it was never read. Readers can search the list, filter it by health, field and kind, and sort it. The address keeps what they chose. The reader's browser checks this again, so the page stays right if the runs stop. It costs nothing, and hiding staleness would contradict the product.

### 4.11 Beyond mathematics

This section designs the growth to all fields. Field phase 2 is live. The layer that all fields share is built, and the other phases are being built on it at the same time. See [ADR 0013](decisions/0013-beyond-mathematics.md).

#### What a page is in other fields

Mathematics has lists of open problems. Other sciences mostly do not. [OpenFrontiers](https://arxiv.org/pdf/2610.37739) collected 12,151 open problems, and 93.4% are mathematics. The other sciences have findings that others then tried to repeat. So the page stays the same and is filled differently:

| | Mathematics | Other sciences |
| --- | --- | --- |
| Problem | "Does every elliptic curve satisfy BSD?" | A question a finding answers: "Does using willpower make you worse at the next task?" |
| Statement | Formal, with versions | A finding with its context: population or object, measure, conditions, dataset version |
| Claim | A proof | The original paper, or a later study |
| Evidence | Paper, Lean file, checker log | Paper, data, code, preregistration |
| Check | Re-run of a proof checker | Same data re-run, or a repeat with new data |

**Which findings get a page.** Only one with a check or an event on record: an independent repeat, a re-run, a change of official status, a verdict from an expert group or assessment body, or a retraction of a paper we already hold. A paper alone never creates a page. This rule keeps the site from becoming a copy of the literature.

**Open questions are the exception.** Since 2026-12-24 a question also gets a page when a reference work, a public body or a published priority list calls it open. The headline names who says so, and that we did not check. A paper that merely ends with "more research is needed" is not such a list.

#### Status words by tier

Allowed values live in `packages/core/src/vocab/<tier>.ts`.

| Tier | Positions a source can take | Dimensions that apply |
| --- | --- | --- |
| `formal` | As in 3.3 | The nine in 3.3 |
| `computational` | `reported`, `reproduced`, `not_reproduced`, `superseded`, `solved_unspecified`, `stated_open` | All but `formalized` and `machine_checked`, plus `reproduced` and `retracted` |
| `empirical` | `candidate`, `reported`, `confirmed`, `mixed`, `not_replicated`, `unlikely`, `inconclusive`, `disputed`, `refuted`, `retracted`, `solved_unspecified`, `stated_open`, `discarded`, `assessed_high`, `assessed_medium`, `assessed_low` | Same |
| `interpretive` | `argued`, and `solved_unspecified` or `stated_open` for a puzzle such as an unread script | None yet |
| `security` | `broken`, `partly_broken`, `attack_reported`, `quantum_broken`, `flaws_reported`, `no_attack_listed`, `approved`, `approved_with_limits`, `being_retired`, `not_approved` | None yet |

Two dimensions are added: `retracted` in field phase 1 and `reproduced` in field phase 2:

| Dimension | Values | Who can assert it |
| --- | --- | --- |
| `reproduced` | `passed`, `partial`, `failed` | A non-claimant who re-ran the **same** data or code |
| `retracted` | `corrected`, `expression_of_concern`, `retracted`, `reinstated` | A publisher, or an index reporting the publisher |

Outside mathematics, `replicated` requires **new** data. `retracted` applies to the paper that a claim rests on, in every tier but `formal`. A notice about a paper that is evidence, such as a repeat study or a proof, shows beside that paper in every tier. What a retracted paper found no longer counts for or against a claim.

#### Headlines outside mathematics

Take the first matching rule.

| Rule | Condition | Headline |
| --- | --- | --- |
| E1 | The newest notice about the paper is `retracted: retracted` | The paper behind this has been retracted. |
| E3 | Outside repeats exist and have different results | Repeat studies of this paper had different results. |
| E4 | Outside repeats exist and none found it | Reported, but {a repeat study or repeat studies} did not find it. |
| E5 | Outside repeats exist and all found it | Reported, and found again by {repeat studies}. |
| E10 | Outside repeats exist and all found it only in part | Reported, and only partly found again by {repeat studies}. |
| E6 | `reproduced: failed` or `partial`, and no outside repeat | Reported, but running the same data again raised problems. |
| E7 | `reproduced: passed`, and no outside repeat | Reported. The same data gives the same result. We know of no repeat with new data. |
| E11 | The only repeats share an author with the paper | Reported. The only repeat studies we know of share an author with the paper. |
| E9 | Otherwise | Reported. We know of no outside check. |

These rules come first when a source with a list of its own takes a position:

| Rule | Condition | Headline |
| --- | --- | --- |
| E21 | An early approval is `approval_withdrawn` | Approved early. The approval was later withdrawn, according to {source}. |
| E20 | `benefit_verified` | Approved early. The required trials later confirmed a benefit, according to {source}. |
| E19 | `approved_early` | Approved early. The trials that must confirm a benefit are not finished, according to {source}. |
| E13 | One says `confirmed` and another gives a doubt, or one says `reported` and another `refuted` or `disputed` | Sources disagree. {A} says “{its own word}”, and {B} says “{its own word}”. From three sources on, our words: {A} says confirmed, and {B} and {C} say refuted. |
| E23 | Listed as `discarded` | Discarded by science, according to {source}. |
| E22 | Listed as `solved_unspecified` | Settled, according to {source}. |
| E33 | `partly_settled`, on a page about a whole topic | Settled in part, according to {source}. |
| E24 | `awarded` | Recognized with the {prize}. |
| E26 | `confirmed` by reviews of the evidence only | Supported by the evidence, according to {source}. |
| E28 | `confirmed` by panels that give advice only | Recommended by {source}. |
| E29 | `not_replicated` by such panels only | Advised against by {source}. |
| E43 | `disputed` by such panels only | Weakly advised against by {source}. |
| E30 | `confirmed` by regulators only | Approved by {source}. |
| E31 | `refuted` by regulators only | Rejected by {source}. |
| E34 | `solved_unspecified` for a disease | Wiped out, according to {source}. |
| E35 | `confirmed` for the cure of a disease | Can be cured, according to {source}. |
| E36 | `mixed` for the cure of a disease | Can be cured in some cases, according to {source}. |
| E37 | `stated_open` for the cure of a disease | No cure yet, according to {source}. |
| E38 | `confirmed` for a medicine for a disease | A medicine for it is approved, according to {source}. |
| E39 | `stated_open` for a medicine for a disease | We found no approved medicine for it on the list of {source}. |
| E40 | `candidate` for the cure of a disease | Most people get better, according to {source}. |
| E41 | `reported` for the cure of a disease | Can be treated, according to {source}. We found no clear statement about a cure. |
| E8 | Listed as `confirmed` | Listed as confirmed by {source}. |
| E2 | Listed as `refuted` | Listed as refuted by {source}. |
| E16 | Listed as `retracted` | Listed as retracted by {source}. |
| E46 | `not_replicated` by organizations that answer questions only | No, according to {source}. |
| E15 | Listed as `not_replicated` | Tested and not found, according to {source}. |
| E44 | Listed as `unlikely` | Considered unlikely, according to {source}. A second sentence names a source that sees some evidence, or too little. |
| E14 | Listed as `disputed` or `mixed` | Listed as disputed by {source}, or Listed with mixed results by {source}. |
| E18 | Rated by an assessment | Stated with high confidence by {source}. |
| E42 | `candidate` by panels that give advice only, and nothing above | Weakly recommended by {source}. |
| E27 | `candidate` by reviews of the evidence only, and nothing above | Some evidence supports it, according to {source}. That is not enough to be sure. |
| E12 | Listed as `candidate`, and nothing above | Listed as a candidate by {source}. Not confirmed yet. |
| E45 | `inconclusive`, and nothing above | No clear answer, according to {source}. |
| E25 | Only listed as `stated_open` | Listed as open by {source}. We have not checked whether it still is. |
| E32 | Only listed as `stated_open`, by reviews or panels | Too little evidence to say, according to {source}. |

**When a test counts as "not found"** (since 2026-12-27, after an outside review): only when the source itself says that the effect is absent, next to nothing or the opposite, or gives a range too narrow for one that matters. "No significant effect" or "no clear evidence" alone is `inconclusive`, and "unlikely" is `unlikely`. Neither counts as settled.

**Quotation marks** stand only around what a source says word for word. For sources that give a mark, a number or a place on a list, `words` is `ours` in `packages/core/src/source-traits.ts`, and the page prints our description of them without marks. The same file says of which sources we wrote the sentences, which are never "quoted from" them.

What a source's word rests on is `verdict` in the same file, since 2026-12-26, after an outside review: a review of the evidence, the answer of an organization to a common question, the advice of a panel, or the decision of a regulator. A source without a line there keeps a list. The positions stay the same, so the rings, the disagreements and the API do not depend on it. The consensus of experts who rate how sure they are is E18, and early approvals of drugs are E19 to E21.

A source that only says `reported` leaves the page to the rules about papers above. A source can pass on the verdict of somebody else, such as an expert group. The position then names that party in `said_by`, and two parties in one source can disagree.

`candidate` against `confirmed` is a disagreement, and the headline adds that one source still says candidate. When independent sources take opposing positions in mathematics, the disagreement sentence from 3.3 is added. A source's own scale, such as GenCC's "limited" or the IPCC's "high confidence", is mapped to a position and always shown in its original words.

The `computational` tier has a table of its own. Here `reproduced` means that somebody else ran the same code, test or steps, and `replicated` that they got there in their own way, which counts for more.

| Rule | Condition | Headline |
| --- | --- | --- |
| C1 | The newest notice about the paper is `retracted: retracted` | The paper behind this has been retracted. |
| C2 | Outside checks have different results | Reported. Outside checks had different results. |
| C3 | Every outside check is `failed` | Reported, but an outside check did not get the same result. |
| C4 | `replicated: passed`, and nothing against it | Reported, and an independent attempt got the same result. |
| C5 | `reproduced: passed`, and nothing against it | Reported, and somebody else ran the same thing and got the same result. |
| C6 | Every outside check is `partial` | Reported, and an outside check got only part of the result. |
| C7 | The only checks are by the people who reported it | Reported. The only checks we know of are by the people who reported it. |
| C9 | No report of our own, and listed as `solved_unspecified` | Settled, according to {source}. |
| C10 | No report of our own, and listed as `stated_open` | Listed as open by {source}. We have not checked whether it still is. |
| C8 | Otherwise | Reported. We know of no outside check. |

The `security` tier is about schemes that keep data safe. No source can show that one is safe, so no headline says so.

| Rule | Condition | Headline |
| --- | --- | --- |
| K1 | Listed as `broken` | Listed as broken by {source}. |
| K2 | Listed as `partly_broken` | Listed as broken in some versions by {source}. |
| K3 | `attack_reported` | A serious weakness is reported by {source}. |
| K4 | `quantum_broken` | A large quantum computer would break it. |
| K5 | Agencies give different advice | Agencies differ. {Each advice, and who gives it} |
| K6 | Agencies give the same advice | Approved by {agencies}. |
| K7 | `flaws_reported` | No confirmed serious attack on the design is listed. Smaller or unconfirmed flaws are reported by {source}. |
| K9 | `stated_open`, for a question about ciphers in general | Listed as open by {source}. We have not checked whether it still is. |
| K8 | Otherwise | No attack is listed. That does not show that it is safe. |

K1 to K3 add the names of sources that do not list an attack. K1 to K4 add the advice of agencies.

The `interpretive` tier compares the dates that scholars give. It says how far they are apart, and never who is right.

| Rule | Condition | Headline |
| --- | --- | --- |
| I5 | Listed as `solved_unspecified` | Settled, according to {source}. |
| I6 | Listed as `stated_open` | Listed as open by {source}. We have not checked whether it still is. |
| I1 | A start or an end differs by more than five years | {n} sources differ. They put its start from {year} to {year}. |
| I2 | At least two sources, and no such difference | {n} sources give the same dates. |
| I3 | One source | One source dates this. |
| I4 | A view that is not about dates | Scholars have views on this. |

Dates that a list gives in its own name are not counted when a named author gives exactly the same, because the list most likely took them from there.

A live `expression_of_concern` on the original paper is always added as a second sentence. So is a re-run that raised problems when repeats exist. A repeat that its own source calls uninformative does not count as passed or failed, and the page still lists it. The site never pools results or says what is true.

As built for psychology and the social sciences on 2026-12-24:

- **A page is about a paper.** FORRT pairs a repeat with a paper and not with one finding in it, so the headline says "the paper" and "repeat studies of this paper". The DOI is the identity of the page.
- **What was tested** is a sentence that FReD holds for the paper. Without one the page shows the title of the paper and says that no source describes the finding in words we may show.
- **Outside** means sharing no author, as FORRT records it. If FORRT does not say, the page shows "Not known" and the repeat counts as outside.
- **"Computational issues"** in FORRT becomes `reproduced: partial`, the milder reading. Its original words are shown.
- **The authors of a study count as one actor** of the kind `team`, named "Hagger et al. (2016)". The site has no page about a person.
- **Assertions about a finding are replaced on every run**, unlike in mathematics. FORRT corrects its own reading, and a mistake must not stay. The versions of its records keep what it said before.
- **A paper about health** follows the extra rules for medicine below. Papers whose subjects are in no open field, or are unknown, wait. Each run reports how many.
- **Dates can be a year only**, because that is all FORRT gives.

As built for computer science on 2026-12-24, and live from that day under the owner's decision for new fields, without a researcher's check or a week in shadow:

- **Two kinds of page.** One is about a paper whose results the artifact evaluation committee of its conference got again. The other is about the score that the makers of an AI model reported on a public test, and that Epoch AI ran too.
- **Only a badge that says "reproduced" counts.** Other badges are about the code. A paper without a badge has no page, because most authors never ask for one and that says nothing about their results.
- **A score needs both halves.** A reported score without an outside run gets no page, and neither does a run without a report. So the site never says that nobody checked a model only because a name did not match.
- **"The same" has a margin.** The best outside run may lie below the reported score by twice its own standard error. A lower score counts as "not the same" only if the model was not told to think briefly, and if it did better than guessing. Otherwise there is no page. The page shows both numbers and the margin.
- **One test so far,** GPQA Diamond. It has one fixed set of questions and one way to count. Scores on programming tests depend on the tools around the model, so they do not compare.
- **The field has parts of its own,** "Security and privacy", "Computer systems", "Theory of computing" and "Games". OpenAlex has no such subjects, and ReproDB sorts its conferences this way. Since 2026-12-25 it also has "Robotics", which OpenAlex files under control engineering and artificial intelligence, "Databases and search", and "Software engineering", its subfield 1712. Since 2026-12-26 "Software verification" holds programs that are proved correct, in the `formal` tier. Since the same day the field is in the `empirical` tier, like artificial intelligence and software engineering, because most answers there come from studies. Games, security, computer systems and the tests of AI models stay in the `computational` tier: their pages say what a program computed. Since 2027-01-02 "Attacks, privacy and their users" holds the questions on security that studies answer, because a page keeps one tier and "Security and privacy" is in the other. That made two parts of studies needless. "Studies of software work" joined "Software engineering", and "Studies of search and data" joined "Databases and search", since a reader looks for one list on each. OpenAlex subfield 1710, "Information systems", goes with 1802, "Information systems and management", and 1706, "Computer science applications", with 1709, on how people use computers. `JOINED_SUBFIELDS` has both.
- **Artificial intelligence is a field of its own** since 2026-12-25, because readers look for it by that name. OpenAlex has it as a part of computer science, so its subfield 1702 is mapped to our field in `packages/core/src/fields.ts`.
- **Linguistics is a field of its own** since 2026-12-25. OpenAlex has it twice, as 1203 under the humanities and 3310 under the social sciences, and both are mapped to our field. Its parts are "Language families", "Grammar" and "Writing systems". The last is in the `interpretive` tier, because scholars argue for a reading of a script, and the others are `empirical`.
- **Social sciences has a part of our own,** "Research on research", since 2026-12-25: how research is reviewed, checked, repeated and combined, and how far AI can do it. OpenAlex spreads the subject over several subfields.
- **History is a field of its own** since 2026-12-25, for questions that evidence can settle. "Why did Rome fall?" is not one. OpenAlex has it as subfield 1202 of the humanities, which is mapped to our field. Its parts are "Authorship", "Coded documents", "Lost ships and treasures" and "Doubtful finds". Archaeology, with its lost places, periods and Roman roads, is a field beside it, and ancient scripts are in linguistics.
- **Fields follow what readers look for, and not only OpenAlex,** since 2026-12-25, after an outside review. Climate science, ecology and evolution, public health and nutrition, education, law and politics, archaeology and anthropology, and statistics and probability are fields of their own. Each takes over subfields that OpenAlex files in up to three places. The mapping is in `packages/core/src/fields.ts`, and old list addresses redirect.
- **A subject becomes a field when it has earned it,** since 2026-12-26, after a fourth outside review. The owner chose "About 50, if they earn it" over the 60 to 75 fields that the review asked for. A subject that readers look for becomes a field once it has about 100 problems, at least a tenth of them open and a tenth settled, from at least two sources with five problems each. Fourteen did that day: decision science and operations research, water science, weather, natural hazards, transportation, pharmacology and toxicology, mental health, cell and developmental biology, animals and marine life, conservation, crime and forensic science, jobs and labor, sociology, and art history. Eight more followed the same day, once their new sources were in: software engineering and verification, oceanography, fossils and ancient life, electrical engineering and power, civil engineering and buildings, aerospace, plant science, and historical mysteries. Fourteen more followed on 2027-01-02, after another outside review, when the owner said yes to 69: genetic conditions, cancer, infectious diseases, biochemistry and biophysics, particle and nuclear physics, condensed matter and optics, quantum information, mechanical and manufacturing engineering, robotics, international relations and conflict, urban planning and geography, decipherment, film, and music. Arts and literature then held only literature, so that is its name now. Ten that were short of problems or sources came next, 79 in all: aging and longevity, biomedical engineering, semiconductors and nanotechnology, fluids and acoustics, soil and forestry, astrobiology, demography and migration, media and communication, human-computer interaction, and cybersecurity. The field that it leaves has to stay useful. That is also why ecology is no longer 97% lists of species. Look at `subjectCoverage` in `apps/site/src/lib/coverage.ts` for what the others lack.
- **A field that is too small stands inside a larger one.** Nursing, dentistry and the health professions are parts of medicine, and veterinary medicine is a part of agriculture. They keep the rules for medicine, which go by the OpenAlex number of the part or of its field. To give one its own place, take it out of `FOLDED_FIELDS`.
- **Operations research is in both fields,** mathematics and decision science, like class 68 below. Questions of cognitive neuroscience are in neuroscience and in psychology, where the papers on it are, so that one list has all. That part of psychology is called "Memory, perception and judgment" since 2027-01-02, because most of its papers look at no brain, and two subjects had the same name.
- **A field without problems leaves the data.** The resolver drops the row of a field or part once nothing is in it, so the bulk download lists no empty ones.
- **Education and crime are sorted by the words of a title,** since 2026-12-26, because their sources name only the whole subject. The rules are in `packages/core/src/parts-by-title.ts`, narrowest first. Water science, transportation, astronomy and climate use them too. In education, a title that fits none goes to "Achievement at school". Since the same day no field with parts keeps problems of its own.
- **A title can add a second subject,** by `ALSO_BY_TITLE` in the same file. A question on batteries that a chemistry list has is also in energy storage. Each rule looks only in the fields where its words mean the same. It adds places of the same tier only, because a page has one tier. So the experiments on moral judgment stay in psychology, and are not in ethics. Robots, AI, screens, simulations, decisions and supply chains come up in many fields, so each has a rule too.
- **A title can add a second class of mathematics,** since 2026-12-26, by `packages/pipeline/src/resolve/classes-by-title.ts`. Most open problems come with a subject area of arXiv, and it has none for optics, potential theory or the mechanics of solids. So a question on black holes stood under differential geometry alone. The rule adds a class and never takes one away, and only for a problem that is in mathematics already. Theorems whose names do not say their subject are listed one by one.
- **A broad subject gives way to a narrow one.** When OpenAlex files a paper under "Developmental and Educational Psychology" and also under "Education", it is in education. Papers under "Sociology and Political Science" move to law, politics or public policy in the same way.
- **Artificial intelligence has eight parts of our own:** abilities and scaling, how models work inside, safety and alignment, tests and scores, AI in society, machine learning, language and speech, and computer vision. The last takes over OpenAlex subfield 1707. The questions were sorted once, by hand, by the sections of the paper that lists them.
- **Statistics is in both fields,** like class 68 below. Classes 60 and 62 stay in mathematics.
- **Genetics and molecular biology has two parts of our own** since 2026-12-25, "Gene regulation" and "Genome and protein design". OpenAlex spreads both over several subfields. They follow the rules for medicine, like the rest of the field.
- **Quantum information is in both fields,** mathematics and its own, like class 68 below. It is class 81P.
- **Rules by title still see a field that has left a larger one.** A rule that looks in medicine looks in cancer too. `LIFTED` in `parts-by-title.ts` says which field came from where.
- **Cybersecurity has two parts,** because a page has one tier. One holds attacks and bugs that a program showed, the other what studies and trials found.
- **Phantom islands are a subject of history** since 2027-01-02. They were in urban planning and geography, which has questions on streets, traffic and floods in cities from other fields instead.
- **Climate science has four parts** since 2027-01-02: warming and its causes, risks and effects, ice and sea level, and carbon storage and climate action. Its sources name only the whole field, so the words of a title decide, as in education. Until then its one part held the same problems as the field.
- **Class 68 of mathematics is in both fields.** The problems of theoretical computer science, such as P versus NP, are in mathematics and in "Theory of computing", a part of computer science in the `formal` tier. The resolver adds the second place, so no source has to.
- **The comparison is ours, and the page says so.** The position is stored with the method `derived`. Scores are compared before entries without a claim are dropped, because a run says nothing until it is set beside a report.
- **What makers report comes from them:** from the model's own card, or from a page of theirs that a list links to. Scores from several tries at each question, or with tools, are left out. So are older models that a page repeats beside a new one.

As built for cryptography and archaeology on 2026-12-24. Both are live under the owner's decision for new fields, without a researcher's check or a week in shadow. The owner also accepted two shortfalls: cryptography has 85 matched pairs and not 100, because its sources share no more, and the second source of archaeology reaches only 8 of its pages.

- **A page about a scheme** says who lists an attack and what agencies advise. The schemes are 119 entries of China's competition for new encryption, those in NIST's, and the methods in use today. Two teams follow the new ones, and their entries meet by the number that the competition gave.
- **A finding counts as an attack** only if its source calls it confirmed, serious and about the design. Mistakes in code and open leads show as "smaller or unconfirmed flaws".
- **A page about a period** asks when it began and ended in one area. It exists only when at least two independent authors date it and their dates overlap. Two books by one author are one view. Names are compared as written, so "Bronze Age" and "Bronzezeit" do not meet.
- **"Phase 2" and the like get no page**, because the name means something else at each site.
- **A date with a forgotten minus sign is left out.** It shows when another author has nearly the same year before Christ.
- **ChronOntology adds to pages and opens none.** It names 8 of the 244 periods in the same way as PeriodO. That is thin for a second source. The comparison itself does not rest on it, because PeriodO holds the views of many authors.

**What has no source.** Nothing is filled in by hand for these:

- **History of science.** No open list of its questions or disputes was found in a form that a program can read. Wikipedia has lists of disputed discoveries, as text and under a license we do not copy.
- **The other humanities.** The same. A page needs two named views on one question, and only the dating of periods is recorded that way.
- **Verified software.** The [Archive of Formal Proofs](https://www.isa-afp.org) is open and could be read. It holds finished proofs that a computer has checked, and no second source says anything about the same ones. Every page would say the same thing and compare nothing. Its well-known theorems of mathematics are read since 2026-12-26, by `isabelle-afp`.

#### Worked example: ego depletion

This tests the model on a question from psychology. The facts come from the [Wikipedia article](https://en.wikipedia.org/wiki/Ego_depletion) and the papers it cites, read on 2026-12-23. The papers were not each opened.

| Record | How it is stored |
| --- | --- |
| [Baumeister and others, 1998](https://doi.org/10.1037/0022-3514.74.5.1252): people who resisted chocolate gave up sooner on a puzzle | Claim, `claimed: asserted` |
| [Hagger and others, 2010](https://doi.org/10.1037/a0019486): 198 tests pooled, d = 0.6 | Evidence, `stance: supports`. A pooled analysis is not an independent repeat |
| [Hagger and others, 2016](https://doi.org/10.1177/1745691616652873): about two dozen labs, 2,141 people, no effect found | `replicated: failed` |
| Baumeister and Vohs dispute the 2016 method | `refuted: disputed`, on the claim made by the 2016 study |
| [Vohs and others, 2021](https://doi.org/10.1177/0956797621989733): 36 labs, 3,531 people, d = 0.06, no effect found | `replicated: failed` |

Rule E4 gives: **"Reported, but repeat studies did not find it."** The page lists all five records, including the authors' objection. One lesson follows. A researcher who disputed the 2016 study led the 2021 one, so who ran a repeat matters to readers. `replicated` therefore stores any overlap between its authors and the authors of the original, and the page names who ran each repeat.

#### Matching outside mathematics

Three rules join A1 to A6. They accept automatically:

| Rule | Signal | What it joins |
| --- | --- | --- |
| `A7` | Same DOI, after normalizing | The same **paper**. Never two findings |
| `A8` | The source itself pairs a repeat with an original | The repeat's claim to the original's statement |
| `A9` | The same key for the thing itself, such as `exoplanet:kepler-22-b` | A record, and its claims, to the page of that thing |

One paper often reports several findings, so a shared DOI does not make two findings the same. There is no text matching of findings. If a source does not name the original, the repeat stays unlinked.

**How a source asks for a page (A9).** Its adapter returns `page` with a key, a title and subfields. Records with one key share one page with one statement, whatever their source. The key decides the number of the page for ever. A record with `opens: false` adds to a page and never makes one, and one with `opens: 'alone'` makes one only while no other record does. When a page is no longer asked for, it is taken down and keeps its number. In a field of mathematics, a page whose name is the name of a problem we already list is held back and counted, because it may be the same problem.

**Duplicates.** Every run looks for them before it makes a page, and nobody has to review the result. Pages of different sources join when their titles are the same apart from case, punctuation, articles and plurals. The page with the older number stays, and the other address leads there. A short title must also be in the same science, and does not join an answer with an open question. Pages stay apart when one source has two things of that name, or when their measurements differ. A record that repeats the same paper or the same library adds no second voice. A page that would be new is kept back when another source's page rests on the same paper and both give an answer, or when their titles are much alike. A page that is already public is never taken down on such a suspicion. Two wordings of one question from different papers are not found.

**Who worded it.** Most lists give a name and a verdict and no sentence. An adapter that words the statement itself sets `our_words` beside the details, and the page then credits no source with them. Such a page gets no AI-written question, because its sentence is plain already.

**When sources name a thing differently.** A record can carry more keys in `also`, such as the names a planet has in other catalogs. They count only for a record that has no page by its own key and does not open one with `opens: true`. It joins the one page that fits. If two fit, or if its source already has a record there, it joins none. `agrees` holds measured values, such as the length of a planet's year. When two records give the same one and differ by more than 1.5 times, they are not about the same thing, even under the same key. Every record kept off a page is counted in the report of the run, because a missing record does less harm than a verdict on something else.

**One paper is one claim.** A source that lists papers says so in its manifest. The ID of its record is the DOI, and the claim about the paper is shared by all such sources.

#### Fields and subjects

The subject tree uses [OpenAlex topics](https://help.openalex.org/data/topics/): 4 domains, 26 fields and 252 subfields. OpenAlex data is [CC0](https://help.openalex.org/api/). Mathematics keeps its MSC codes below that. One tree avoids inventing and maintaining our own. The whole table is in `packages/core/src/fields.ts`, with a tier for each field. It also holds the few fields that OpenAlex lacks, and `OPEN_FIELDS`, the list of fields whose pages may show. Pages in any other field are held back and counted in the report of each run.

#### Field phases

Every field in the [OpenAlex subject list](https://api.openalex.org/fields) has a phase, so nothing is left undecided. The owner asked on 2026-12-24 to start all of them, so they are built at the same time. Sessions are *estimates*, and later ones are less certain.

| Phase | Fields | What a page asks | First adapters | Main tier | Sessions |
| --- | --- | --- | --- | --- | --- |
| **0. Launch** | Mathematics | Is it proved, and who checked? | The six in section 2 | `formal` | 27 |
| **1. Shared layer and neighbors** | Retractions for papers in all fields. Theoretical computer science, quantum information, mathematical physics | Same, plus: was the paper withdrawn? | Crossref with Retraction Watch. OpenFrontiers as a seed list | `formal` | 6 |
| **2. People and society** | Psychology, social sciences, economics, business, decision sciences | Did it hold up when others tried it? | FORRT, SCORE | `empirical` | 6 |
| **3. Physics and astronomy** | Particle physics, astronomy, condensed matter and the rest of physics | Is it confirmed, a candidate, or refuted? | NASA Exoplanet Archive, exoplanet.eu, Particle Data Group, gravitational-wave catalogs | `empirical` | 5 |
| **4. Computing and AI** | Computer science, AI capability claims | Do outside runs match the claimed score? | Epoch AI | `computational` | 5 |
| **5. Biology** | Genetics and molecular biology, neuroscience, immunology and microbiology, ecology and organisms | Do expert groups agree on the evidence? Did the experiment repeat? | GenCC, FORRT, the Mammal Diversity Database with ITIS | `empirical` | 6 |
| **6. Matter and engineering** | Chemistry, chemical engineering, materials, energy, engineering | Was the predicted material made? Who measured the record? | Materials Project, NREL solar cell records | `computational` and `empirical` | 5 |
| **7. Earth and environment** | Earth and planetary science, climate, environmental science, agriculture | How sure do the assessments say we are, and has that changed? | The Fifth US National Climate Assessment, and the IPCC's risk diagrams | `empirical` | 5 |
| **8. Medicine and health** | Medicine, pharmacology, nursing, dentistry, veterinary, health professions | Did later trials agree with the first one? | FDA lists of accelerated approvals, FORRT | `empirical` | 6 |
| **9. Humanities and nearby areas** | Archaeology and cryptography. History since 2026-12-25. Nothing to read for history of science, the other humanities and verified software | When was it, according to whom? Is this scheme broken? | PeriodO, ChronOntology. PQShield's zoo, ngcc.dev, crypto-status | `interpretive` and `security` | 5 |

Phases 1 to 9 add about 49 sessions to the 27 for launch. The owner chose phase 2 on 2026-12-23 (decision 6 in 8.5), and asked for all fields to be scoped. Later phases can swap without changing the design. Medicine waits because errors there can hurt people. Humanities wait because their tier is the hardest to state fairly.

#### Scope of each phase

**Phase 1.** In: a weekly lookup of every DOI we hold, and problems whose statements fit the `formal` rules. Out: a page for each retracted paper. Risk: the license of each OpenFrontiers collection differs, so each is checked before use.

As built for the three subjects on 2026-12-24:

- Three lists open pages, each read without manual work: the QIQCOP Zoo (quantum information), Open Problems in Quantum Mechanics (quantum information and mathematical physics) and The Open Problems Project (computing theory). OpenFrontiers is not used, because it copies lists under mixed licenses.
- From Open Problems in Quantum Mechanics, only entries marked "Sharp" get a page. The others are programs of research, which nobody can call solved. "Improved" counts as open, and "Claimed solved" as a claim.
- The Open Problems Project has no license, so a page gives the title, the status and a link. An entry whose status is a story and not a word gets no page.
- A page that rests on such lists looks like the pages of other fields: the headline, the question as its source wrote it, and what each source says. When a claim is joined to it, it becomes a page about proofs.
- Once a week Crossref is asked about every paper that a page is about or gives as evidence, about 4,600 in December 2026. References that a source only cites are left out, because no page shows them. Papers on arXiv have no notices at Crossref.
- The same question in two lists has one page where the titles are the same (see Duplicates in 3.6), and otherwise only where Claude read both wordings and they agree. The lists link to each other far more often, but such a link can mean "related". The pairs are in `packages/adapters/open-quantum/same.ts` and `curation/matches.yaml`, and 111 labeled pairs test them. A pair that is missing costs a second page and nothing else, so nobody has to keep the list up to date.

**Phase 2.** In: findings with at least one repeat. A repeat by the same authors counts for a page, and the headline says so. Up to 3,134 pairs in FORRT, and about 3,900 claims evaluated by SCORE. Out: pooled estimates of our own, and rankings of authors or journals. Risk: authors who object. Overlap between the two sources must be recorded as lineage.

**Phase 3.** In: planets of other stars, particles and gravitational waves, each with the verdict of the lists that keep them, including planets later refuted. Out: a page for each of thousands of routine measurements.

As built on 2026-12-24, and live since the same day:

- **Planets.** The NASA Exoplanet Archive opens a page for each planet it lists or has removed, about 6,560. exoplanet.eu adds its own verdict to those. It opens a page for a planet that NASA does not list when it calls it unconfirmed, controversial or retracted, about 110, and since 2026-12-25 also when it calls it confirmed, 797 more. It uses that word for brown dwarfs too, and for bodies without a star. So a confirmed one needs a star and at most 30 times the mass of Jupiter, which is where NASA draws the line. About 3,000 routine candidates get no page. Neither does an entry whose year has exactly the length of one on another page, because it is most likely the same planet under another name.
- **Particles.** The Particle Data Group rates 416. It is the only list of its kind, so these pages have one source.
- **Gravitational waves.** The LIGO, Virgo and KAGRA teams list 521 signals, and an outside group searched the same data and lists 42. Their "confident" only means that the signal is more likely real than not. We therefore say `confirmed` only at 99% or more, and `candidate` below that. That line is ours, and the page shows the chance that the teams give.
- **Condensed matter has open questions and no registry of results.** Since 2026-12-25 its open questions come from papers and reports (data-source audit, "Physics"). Curated entries for claims such as [LK-99](https://physicsworld.com/a/room-temperature-superconductor-lk-99-fails-replication-tests/), the supposed room-temperature superconductor, would each need a new check every 90 days. The retraction layer covers its papers.

Astronomy is a field of its own since 2026-12-25, because readers look for it by that name:

- **Eight parts of our own,** such as "Solar System", "Cosmology" and "Signals from space". OpenAlex has one subject for all of them, 3103, which it files under physics. Both are mapped in `packages/core/src/fields.ts`. Problems keep their numbers and addresses, and the old list address redirects.
- **Gamma-ray sources.** The Fermi telescope sees 7,220, and for 2,114 of them nobody knows an object that could be the origin. A page says "settled" only when the list calls the object identified. One that merely lies in the right place is a candidate.
- **Asteroids.** Sentry lists about 2,280 for which an impact is not ruled out, and 3,620 that were cleared. A page shows the odds, because the question alone would alarm people. When NASA removes an asteroid, its page becomes settled on that day.
- **Both count in small groups** in the rings, like every collection of near-identical entries.

New results arrive without manual work: the planet catalogs are read every day, the list of the gravitational-wave teams every week, and the slower lists every month.

**Phase 4.** In: published scores that someone else has re-run on the same test. Out: opinions about which AI is best, and any leaderboard of our own. Every score shows its test version and date. The label "may be out of date" that was planned here is not needed: a page is about one fixed version of a model, and shows the date of each run.

**Phase 5.** In: links between genes and diseases as judged by several expert groups, results of organized repeat projects, and tested conservation actions. GenCC suits this site best, because it already keeps each group's verdict. In December 2021, [246 genes had conflicting verdicts](https://pmc.ncbi.nlm.nih.gov/articles/PMC7613247/) for the same disease and inheritance. The cancer biology project repeated 158 effects from 23 papers. Out: individual patients' variants, and any advice on testing. Gene pages follow the extra rules for medicine below.

As built on 2026-12-24: two lists of mammals for a third kind of page, "is this animal a species of its own?", and GenCC for genes and diseases. GenCC, the species pages, and the papers in fields 11, 13 and 28 are open. The maintainer approved gene pages on 2026-12-24. Conservation Evidence is out, because its license forbids commercial reuse. The two repeat projects cannot be read automatically, and FORRT lists many of the cancer repeats. All papers in genetics (field 13) and neuroscience (field 28) follow the rules for medicine, because several link genes to an illness and no subject of theirs says so. A paper about ecology or organisms is held back when any of its subjects is medical. The [audit](data-source-audit.md#gencc) has the numbers and the sources that were turned down.

Since 2026-12-25 UniProt adds "Does the human protein X exist?". Evidence at protein level is `confirmed`. Evidence from the gene at work, or from related species, is `candidate`, because UniProt says that neither proves the protein. "Predicted" and "Uncertain" are `stated_open`. All 20,429 proteins get a page. Nobody has seen 1,761 of them, and when one is seen, its page changes to confirmed. The rings of 6.5 count them as one large collection.

Since 2026-12-25 the settled part of these registries has pages too: a gene link that a single group calls definitive or strong, and the 5,860 mammals that nobody doubts. The rule for all fields is under "Settled entries" below.

**Phase 6.** In: predicted materials later made in a laboratory, and records confirmed by a test center. Out: reaction recipes and anything that explains how to make a hazardous substance. Whether two common solids react at one temperature is a result and not a recipe, so it is in (2026-12-26). Risk: chemistry has no registry of repeat attempts that we could find, so pure chemistry may stay thin.

As built on 2026-12-24:

- **Two kinds of page are live.** Whether a predicted material can be made (354 since 2026-12-25), and crystal structures that were withdrawn (151). Most of the newer ones are mixtures of four or five metals, known by their kind and their metals. The A-Lab robot laboratory and a review of its results disagree about 30 of the materials.
- **Chemistry and materials passed the entry gate** except conditions 3 and 4, which the owner put off. The golden set is in `packages/pipeline/src/resolve/golden-materials.test.ts`. A paper of chemistry or materials that OpenAlex also files under a medical subject is held back with the health papers.
- **Energy and engineering are open** since 2026-12-25, with questions that NASA, the US Department of Energy and published research agendas list as open. The [audit](data-source-audit.md#energy-and-engineering) names the lists. No page is matched by its wording, so condition 2 asks for no golden set of their own. Conditions 3 and 4 follow later, as in other fields. A paper of engineering that OpenAlex also files under a medical subject belongs to medicine.
- **Chemical engineering is open** since 2026-12-25, with 60 questions on catalysts, membranes and other ways to make and separate chemicals. The [audit](data-source-audit.md#chemistry-by-branch) names the papers. Conditions 2 to 4 are as for energy. It was the last field that waited to open.
- **Solar cells use published tables.** The live file of the US laboratory asks its users to indemnify it, and the owner decided on 2026-12-26 not to use it. `solar-cells` reads two tables under CC BY.
- **Any other prediction is known by its database entry or by the paper that tried it**, never by its formula, because one formula can have several structures.
- **Failing once is not proof.** A material that did not form is `not_replicated`, and the page shows the words of the paper. It says nothing about other ways to make it.
- **A withdrawn structure gets a page because a database holds it and marks it.** That is not a page for every retracted paper, which phase 1 rules out.
- **No recipes.** Pages say what was tried and what formed. Ingredients, temperatures and times in the sources are not stored.

**Phase 7.** In: assessment statements with their stated confidence, and how it changed between reports. Out: policy questions and forecasts of our own. Two sources are built: 70 statements of the [Fifth US National Climate Assessment](https://nca5.climate.us/) and 98 climate risks from the [IPCC's risk diagrams](https://climrisk.org/cree/), of which five show how five reports in a row rated them. Both are finished reports, so nothing needs regular attention. Next: the European Commission's [evidence library on farming](https://www.nature.com/articles/s41597-024-03682-6), whose site is closed until January 2027. Rules:

- An assessment's rating is not a check. It gets positions of its own, by low, medium or high confidence, and never `confirmed`. The page shows the original words.
- A statement with several ratings counts as its least sure part.
- The page of a climate risk is about the step from moderate to high risk. It takes the rating of the newest report and lists the older ones.
- Statements about health wait for the rules of medicine. Statements about society, energy and policy are not read.
- The US statements were picked once, by reading every rated sentence in 20 chapters. A key message is written as a paragraph, and most of its sentences make no sense alone.
- The text of the IPCC is not stored, because its [terms](https://www.ipcc.ch/copyright/) allow only short excerpts. This rules out ClimateX, which copies 8,094 statements.

Since 2026-12-25 two registries add questions about Earth itself. The International Commission on Stratigraphy says which geologic ages have an officially agreed start: "Ratified" is `solved_unspecified`, and everything else is `stated_open`. The Smithsonian's Global Volcanism Program says how good the evidence is that a volcano erupted in the past 11,700 years: an eruption that was seen or dated is `confirmed`, "Evidence Credible" is `candidate`, and "Evidence Uncertain" is `stated_open`. Until 2026-12-25 a volcano that somebody saw erupt had no page.

**Phase 8.** In: questions where a trial was followed by another trial of the same treatment and outcome. Out: doses, personal advice and anything urgent. The extra rules below apply. ClinicalTrials.gov forbids automated use of its API, so the first new source is the FDA's lists of drugs that were approved early, on the condition that later trials confirm a benefit. They answer the same question in the words of the regulator. Papers about health that FORRT lists come beside them.

**Phase 9.** In: the dates of historical periods, and "is this scheme broken?" for cryptography. Out: matters of taste, faith or politics, and advice on what to use. Risk: a reader takes "no attack is listed" for "safe", so the page says that it is not.

Since 2026-12-25 the Pleiades gazetteer adds ancient places whose site is lost ("Where was Idistaviso?"), about 380 of its 6,522 entries without a location. The entry has to say in its own description that the place is lost. Peoples, bare names and stock sentences are left out. Pleiades does not say when a place was found, so a place that is found loses its position and never turns into "Settled".

**Left out of every phase:** politics and news fact-checking, legal questions, personal health advice, and forecasts. They have no agreed way to check a claim, other groups serve them, or an error could directly harm someone.

#### Entry gate for a field

All must be true before a field goes live:

1. One adapter is live and a second is at least in shadow. A field with one source cannot show disagreement, so its pages say "one source".
2. Headline rules for its tier exist, with a golden set of 100 matched pairs and no false match.
3. One worked page passes the ten-second test with 4 of 5 people.
4. A person who works in the field has read 20 pages and found no wrong status. They are named if they agree. **This is the one new recurring ask on the owner's time**, once per field.
5. At least 50 pages would exist on the first day.

Psychology and the social sciences went live on 2026-12-24 without conditions 3 and 4, and without the seven days in shadow. The owner chose that. A note on every page said that no researcher had checked it, until the owner had such notes removed from the whole site later that day. On the same day the owner extended this to every other field except medicine and pages about genes: conditions 3 and 4 follow later there, and the rest hold.

Agriculture, earth science and environmental science opened on the same day. Their two climate assessments went live without the seven days in shadow, because both are finished reports that no longer change.

#### Extra rules for medicine

- Every page says it is not medical advice, above the first fact.
- The headline describes studies and never a treatment decision.
- An AI-written explanation says what the question asks. It gives no advice and no dose, and does not say whether a treatment works. Until 2026-12-31 none appeared before a person with medical training had read it. The owner changed that.
- No page is created for a question about doses, or about what a reader should take.

As built on 2026-12-24, in `packages/core/src/medical.ts`:

- **What counts as medicine** follows from the OpenAlex subjects of a page, and nobody decides it by hand. It is the fields from immunology to the health professions, and eight subfields that OpenAlex files elsewhere, such as genetics, toxicology and clinical psychology. One such subject is enough.
- **The notice** is the first line of the page and is part of its description for search engines. The API gives it as `caution` with every problem and status.
- **AI-written text** is of two kinds here. The entries of a collection share one text (`apps/site/src/lib/collection-text.ts`), which the owner allowed on 2026-12-28. It says how such a question is decided and why it matters, and names no result and no advice. Since 2026-12-31 volunteers' agents also explain single questions, under added rules and with a second agent that checks ([ADR 0018](decisions/0018-volunteer-accounts.md)). Their `prompt_version` starts with `volunteers-health-`. Paid jobs write nothing for medicine yet, and the site shows no line for lists, answer or news there.
- **Doses** are found by words in the title and the description. The check refuses too much on purpose, such as studies of radiation doses. Each run reports how many it held back.
- **Publishing** a medical field needs the owner's explicit yes. The owner gave it on 2026-12-24 for medicine and for genes, after seeing pictures of the pages. Conditions 3 and 4 of the entry gate and the seven days in shadow were not met.

#### Settled entries

The owner decided on 2026-12-25 that the site is an index of settled questions as much as of open ones. So an entry that its source calls settled gets a page like an open one. The percentage rule of 6.5 keeps large sets from deciding the number of an area. An entry still gets no page in these cases:

- **The source does not say that it is settled**, or its word for it is unreliable. The [audit](data-source-audit.md#settled-entries-that-get-no-page) lists them.
- **Nobody ever had to find it out.** A catalog of facts holds no question. Most ancient places were never lost, and most crystal structures were never doubted.
- **The same thing has a page already.**
- **A rule for its field forbids it**, such as those for medicine.

#### What must be true at launch

These seams are in the MVP so that nothing is rebuilt later:

- Allowed positions and claim effects are checked in code by tier, not in the database.
- `statement_versions.context_json` holds population, measure and dataset for later tiers.
- `fields` carries a tier and an OpenAlex code from the first row.
- `headline.ts` picks its rule table by tier.
- The API returns `field` and `tier` with every status.

### 4.12 Finding new results

Registries record a result days or months after it appears. This step hears of it on the day. Built 2026-12-24.

**Where it looks.** arXiv's OAI-PMH interface, which is meant for harvesting and gives titles and abstracts away under CC0. `pnpm discover` reads every mathematics paper announced or changed since the last run, about 650 a day, in three or four requests. No key is needed. It keeps a cursor in `state/discover.json`, starts each run with the newest day again, and handles a paper once until its text changes. Raw responses are not kept, because arXiv serves the same records at any time.

**Websites.** Some results are announced on a website first, and some never become a paper. So the same step reads the posts of five labs (OpenAI, Google DeepMind, Google Research, Harmonic, Axiom) and four blogs (Terence Tao, Gil Kalai, the Xena Project, the Lean community). They come from an RSS feed or, where there is none, from the sitemap. Each post from 2026-10-01 on is opened once, and only the passages that name a problem go to the reader, at most 3,000 characters. Every match is a lead, a number too, because a post can give one in passing. Of 174 posts read on 2026-12-24, 14 named a listed problem. One of them was the only sign we had of a claim: Google Research's of a proof of the three-dimensional Bochner–Riesz conjecture.

**Papers of a claimant.** `openai-math` lists over 760 manuscripts, and few of them name one of our statements formally. So each run also takes their titles and abstracts from the saved records, without another request. Three things differ from arXiv:

- A paper that names a problem is listed on its page at once, as not read yet, and an open statement gets headline H19. A page never says "we know of no claimed proof" while a manuscript that names the problem waits.
- A third rule, `title`, finds a paper whose title shares the rare words of ours, such as "Halving lines in the plane" and "A power saving for planar halving lines". It is wrong about half the time, so nothing shows until the reader agrees.
- A paper is matched against each problem once, so a problem listed later still finds an old manuscript. A new edition is read again.

A problem whose main statements the source already claims in full is left out. On 2026-12-27 this gave 86 leads, about $1 to read.

Left out: Anthropic and Quanta Magazine, whose terms do not allow programs to read their pages, and Math, Inc., whose sitemap has no dates. For OpenAI only the summaries in the feed are read. Its manuscripts are a source of their own.

**Which papers concern us.** Measured on 49,544 papers from October to December 2026:

| Rule | A paper matches when | Found | What happens |
| --- | --- | --- | --- |
| `number` | It gives the number of an Erdős problem | 23 | Listed at once, then read |
| `name` | Its title uses the name of a listed problem, or a sentence of the abstract does that speaks of a result and not of an assumption | About 3 a day | A lead. Listed only if the reader agrees that it is the same question |

Only titles and aliases that contain a real name are used, about 300 of them. A longer name is not taken for a shorter one: the Bermond–Thomassen conjecture is not Thomassen's. Papers count from 2026-01-01 for numbers and from 2026-10-01 for names.

**What the paper says.** A model reads the title and abstract beside our statements and answers with one of `settles`, `partial`, `about`, `mentions` or `different`, the statements that are settled in full, whether the result rests on something unproved, and one quote. Code rejects a quote that is not in the paper word for word. When the answer is `settles` or `partial`, a second request looks for the reason why it could be wrong. The weaker of the two answers counts, and only the statements that both name. A statement that has only our own wording, as most from Wikipedia's lists do, is offered too.

**What it can change.** The page lists the paper with its own words, and says that it does not count as evidence. An open statement gets headline H15, which shows up in the list of recent changes. Nothing else moves: a paper found here is no claim, has no level, takes no part in disagreements, and never moves a statement out of "Still open". That takes a source that records it, as in 3.6. A paper that a claim already rests on is not repeated, and what the claim says about a statement counts before the reading. The same holds for a paper that the claim's own source had published by then: on record, OpenAI's result on Birch and Swinnerton-Dyer over number fields covers only a part of our statements, whatever an abstract says.

**Cost.** Matching is free. Reading runs in the Batch API, at most 40 requests a run, and stops at **$15 a month** in code, apart from the limits on writing: [Scheduled jobs](../scheduled-jobs.md). Requests of one run are answered in the next.

**What it misses.** Papers that describe a problem without naming it, results announced only on a website or in a repository we do not read, and other servers. The monthly look for new sources in 4.2 is there to shorten that list.

## 5. Technical stack

### 5.1 Summary

The starting point is the owner's existing production stack: TypeScript, Astro on Cloudflare Workers, Hono, Drizzle over SQLite, Tailwind, Zod, Biome, Vitest, Playwright and pnpm. This project keeps all of it except where a part would be idle.

| Layer | Choice | Same as the existing stack? |
| --- | --- | --- |
| Language | TypeScript, strict | Yes |
| Site | Astro 7, pre-rendered, no React | Yes, without React islands |
| Styles | Tailwind 4 with tokens as CSS variables | Yes |
| API | Hono 5, with OpenAPI made from Zod schemas | Nearly. Zod can now write the schema itself, so `@hono/zod-openapi` is not needed |
| Schema and queries | Drizzle and `@libsql/client` on a local file | Same tools, **no hosted database** |
| Record | NDJSON in a public repository | **Different**, see [ADR 0001](decisions/0001-data-store.md) |
| Search | Our own index files, read by the browser | **Different**, see [ADR 0014](decisions/0014-catalog-files.md) |
| Ingestion | GitHub Actions | **Different**, see [ADR 0008](decisions/0008-ingestion-runtime.md) |
| Hosting | Cloudflare Workers with static assets, and R2 | Yes. **Workers, not Pages** |
| Accounts | GitHub or Google sign-in, in a Durable Object with SQLite, only in `apps/my` | **Different**, see [ADR 0018](decisions/0018-volunteer-accounts.md) |
| Email, error tracking | None | Left out |
| Lint, tests | Biome, Vitest, Playwright, axe-core | Yes |
| Packages | pnpm workspaces, Node 26 | Yes |

### 5.2 Repository layout

Code repository `whatssettled` (AGPL-3.0):

```text
apps/site/            Astro pages, Worker entry, API routes
apps/my/              the Worker for volunteers, at my.whatssettled.com
apps/redirects/       the Worker that sends the other domains to whatssettled.com
packages/core/        dimensions.ts, vocab/, headline.ts, discrepancy.ts, ids.ts, Zod types, record store
packages/adapter-kit/ fetchers by kind, manifest schema, contract tests, drift, adapter:new
packages/db/          Drizzle schema, build-db, queries, Repository interface
packages/adapters/    one folder per source, each with a manifest and fixtures/
packages/pipeline/    run steps, resolve, assert, discover, queue, replay, prompts/
packages/explain/     select, pack, draft, check, publish, prompts/
curation/             curated records, featured list, aliases (YAML)
docs/design/          this specification
```

Data repository `whatssettled-data` (CC BY 4.0), created at milestone 1:

```text
records/<table>/*.ndjson      split by source and first hex digit, sorted by key
ids/*.ndjson                  identifier ledgers
derived/<table>/*.ndjson      disagreements, statuses, changes
state/*.json                  what the pipeline remembers between runs
shadow/                       the same layout, for sources not yet live
.github/workflows/run.yml     the scheduled pipeline
LICENSE, SOURCES.md           license and credits
```

Files are sorted, with one record per line, so a daily diff can be read by a person.

### 5.3 Decision matrices

Each is in its ADR: [data store](decisions/0001-data-store.md), [rendering](decisions/0002-rendering.md), [API](decisions/0005-api.md), [hosting](decisions/0007-hosting.md), [ingestion](decisions/0008-ingestion-runtime.md), [search](decisions/0009-search.md).

### 5.4 Versions

Latest on npm on 2026-12-23: `astro` 7.5.3, `@astrojs/cloudflare` 15.0.0, `tailwindcss` 4.3.5, `hono` 5.0.5, `drizzle-orm` 0.45.4, `zod` 4.6.7, `@biomejs/biome` 2.6.12, `vitest` 5.1.2, `@playwright/test` 1.66.1, `axe-core` 4.14.1, `pagefind` 1.6.0, `katex` 0.19.1, `yaml` 2.9.1, `@anthropic-ai/sdk` 1.25.0. Pin exact versions at milestone 1. Use the TypeScript version set by the repository's tooling.

KaTeX runs at build time and ships MathML only, which every current browser draws. Pages carry no KaTeX fonts, stylesheet or script, and screen readers get the mathematics itself. A page with a formula loads a small part of STIX Two Math, because most phones have no font for mathematics. Letters in a special style, such as ℝ, are written as their own Unicode characters, because browsers ignore the style that MathML gives them.

### 5.5 Dependency policy

- Exact versions, a committed lockfile, and `minimumReleaseAge` of 7 days in pnpm.
- Install scripts are off, except for a named allow-list.
- Runtime dependencies in the Worker: Hono only. Zod checks the answers when they are built.
- At most 25 direct dependencies across the workspace. A new one needs a sentence of justification in its pull request.
- No Azure services, no component libraries, no CSS-in-JS, no client framework.
- Renovate opens one grouped pull request a week. Patch updates merge when checks pass.

### 5.6 Hosting and deployment

- **Account:** the owner's, on Cloudflare. One Worker, `whatssettled`, and two R2 buckets: `whatssettled-data`, private, for raw responses, and `whatssettled-downloads` for the bulk files.
- **Canonical host:** `whatssettled.com`. A 301 keeping path and query from `www.whatssettled.com`, `isitsettled.com`, `www.isitsettled.com`, `problemregistry.com`, `www.problemregistry.com`, `whatissettled.com` and `www.whatissettled.com`, made by a second Worker, `apps/redirects`. It replaces the Single Redirects first planned: Cloudflare creates the DNS records and certificates from its configuration, so nothing is set up by hand and the rule is tested.
- **Mail:** Cloudflare Email Routing forwards `dan@whatssettled.com` to the owner, at no cost. Set up in the dashboard on 2026-12-24. Nothing is sent from the domain.
- **Previews:** each pull request that touches the site gets a Worker Preview, built from the latest data, with `X-Robots-Tag: noindex`.
- **Deploy:** merging to `main`, and each data run, call one reusable workflow. A concurrency group stops overlap within a repository. Both build from the heads of both repositories, so if two finish close together the later one is still correct.
- **Rollback:** redeploy the previous version from the dashboard or the CLI. For bad data, `git revert` in the data repository, then run the workflow.
- **Secrets:** a Cloudflare token limited to this account's Workers and R2 and its three zones, held only by the job that uploads, and an Anthropic key used only by the explanation workflow. Neither is available to pull requests from forks.
- **Headers:** a content security policy with `default-src 'self'` and no inline script or style (Cloudflare's visit counter is allowed, so that visits are counted), HSTS, `nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`.

### 5.7 Testing

| Area | Test | Gate |
| --- | --- | --- |
| Adapters | Fixtures: 20 or more real responses per source, with the expected parse. No network in tests | Every pull request |
| Adapter contract | One shared suite run on every adapter: pure parse, stable hashes, guards present, license and access checked within a year, nothing emitted outside `stores`, unknown status word holds the run | Every pull request |
| Source drift | A weekly live fetch of three records per source, checked against the schema | Opens an issue |
| Identity resolution | `matches.golden.yaml`: 200 labeled pairs, at least 60 of them variants that must *not* match | **Any false merge fails.** Recall may not drop by more than 2 points |
| Headlines | Table test with one case per rule, H1 to H17, plus the seven seed cases | Every pull request |
| Disagreements | Snapshot test over a frozen dataset holding the seed cases | A changed snapshot must be approved in review |
| Idempotency | Run the pipeline twice on fixtures. The second commit is empty | Every pull request |
| Replay | Rebuild from fixture snapshots and compare hashes | Every pull request |
| Accessibility | axe-core on every page type at 390 and 1280 pixels, no sideways scrolling at 320 pixels or with wider text spacing, plus keyboard paths | Zero issues |
| Pages | Playwright: search, open the BSD page, expand detail, follow a source link | Every pull request |
| Search | 100 famous questions of an outside review and 112 searches of our own, each to its page in the first five results ([details](../testing-strategy.md#search)) | Every pull request that changes search. Opens an issue on the live site |
| Links | Internal links in full. External links weekly, sampled | Broken internal link fails |
| Budgets | Page weight, time to the main content, layout shift, file count, build time | See 5.8 |
| Prose | Status words in an explanation, banned words, missing citations | Blocks publication |

### 5.8 Performance budgets

- Problem page: 100 KB or less compressed on first load, fonts included. 10 KB or less of script, and 11 KB for a list, which searches and filters in the browser. What only a search needs loads with a search.
- Largest Contentful Paint of 1.5 seconds or less on a mid-range phone over 4G. Cumulative Layout Shift under 0.05.
- Search results within 200 ms of typing, after the index loads. With 300,000 problems and a processor slowed four times, a filter takes under half a second and a search under one.
- 19,000 files per deployment, which also holds with 300,000 problems. Build time of 10 minutes, or 30 with 300,000.

### 5.9 Cost model

Prices checked on 2026-12-23. Domains are already owned and are left out.

| | MVP | 10 times | 100 times |
| --- | --- | --- | --- |
| Page views a month | 50,000 | 500,000 | 5 million |
| API calls a month | 100,000 | 1 million | 10 million |
| Problems | 2,500 | 25,000 | 250,000 |
| Static requests | $0, not metered | $0 | $0 |
| Workers plan | $0 | $0, or $5 past 100,000 Worker requests a day | $5 |
| Database | $0, none | $0, none | $0, none. The Worker reads packs of files |
| R2 | $0, under 10 GB | About $1 | About $5 |
| GitHub Actions, public repository | $0 | $0 | $0, or a paid runner |
| Explanations | $30 once, then under $2 | Up to $127, capped | Up to $127, capped |
| Reading new papers | About $3 | $15, capped | $15, capped |
| **Monthly total** | **$3 to $7** | **Up to $150** | **Up to $155** |

#### What more fields cost

Fields add records, not much traffic, so the columns above still apply. As an *estimate*, all phases in 4.11 fit the "10 times" column, because a page needs a check on record and very large sources are read by lookup. Two things change:

- **Explanations** cost about $0.15 each, the same as in mathematics. Two hundred per field is about $30, once.
- **Repairs drafted by an agent** have not been measured. They share the monthly cap, so they can delay explanations but cannot raise the bill.

#### Where the cliffs are

1. **100,000 Worker requests a day** on the free plan. The API and the problem pages rendered on demand use them. One badly behaved agent can reach it. So does `/browse`, because its query holds filters. Past the limit all three fail, while the first 1,000 problems and the lists of one filter keep working. The paid plan is $5 a month.
2. **10 milliseconds of processor time for a request** on the free plan. A page on demand takes about 4, mostly to unpack its pack. `PACK_CHARACTERS` in `apps/site/src/packs/build.ts` sets the size of a pack.
3. **20,000 files in one deployment** on the free plan. No longer near: 300,000 problems need about 18,500, and the build stops at 19,000. The paid plan allows 100,000.
4. **500 MB per free D1 database, and 10 GB on paid.** Matters only after the growth move.
5. **Model spend** is the only cost that rises with ambition instead of traffic. It is capped twice.

R2 storage prices rise on 2027-01-01. At this size the effect is cents.

**Since 2026-12-28 we know that the account is on the $5 plan,** so the three limits above do not stop the site.

**Advice given before that:** start on the free plan. Move to the $5 plan the first time daily Worker requests pass 70% of the limit.

## 6. Interface

### 6.1 Structure and navigation

```text
/                         Home
/search?q=                Search results, with the same filters as /browse
/p/{id}-{slug}            Problem page, all levels of detail on one page
/browse                   Every problem, with filters
/sources                  Sources, freshness, licenses
/api                      API guide and downloads
/about                    What settled means, how we count, where it comes from, who runs this
/about/corrections        Every correction, newest first
/donate                   What donations pay for, and a link to pay on Stripe
```

Lists have their own addresses under `/browse`. The full set is in [web-routes.md](../web-routes.md).

Header: name, a menu of every field, Progress, Evidence, Donate, a search box and the way into the portal. On a phone there are icons for search, the portal (a person) and the menu, which has the pages above the fields and folds the fields of each area (2026-12-27, after an outside review). The owner chose this menu on 2026-12-26, and folded How it works into About. Its style is the portal's since 2026-12-29: plain text on the page, with a button to the portal at the end. Footer, the same on every page of the site and the portal, has been short since 2026-12-31, when the owner asked for less of it and no repeats of the menu, and one line on a desktop since 2027-01-01, so that the home page fits the owner's window: the logo, About, Sources, API and data, Privacy and Terms, all of one size. On 2027-01-02 the owner moved About there from the menu, and Contact and Report an error to the section Contact on About. The license of the data is on Terms, About and API and data, and the day of the last check on Sources. The code and its license are on About only. On a phone the menu holds the other pages too, and the search box is a round button that opens over the header. The box offers problems while the reader types, with the field of each, and offers to look in one field only. `Ctrl` or `⌘` with `K` reaches it from any page.

**Six areas.** With more than 30 fields in use, a flat list no longer helps. Every field belongs to one of six areas: Mathematics and Computing, Physical World, Engineering and Technology, Life and Health, Mind and Society, Humanities and History. There were four until 2026-12-26, when an outside review asked for more. Engineering, energy, materials and chemical engineering left the physical world, and history, archaeology, the arts, philosophy and linguistics left mind and society. `apps/site/src/lib/areas.ts` holds which. Names of areas, fields and their parts are in Title Case, with small words such as "and" in lower case, because they stand among questions in sentence case (Dan's question of 2026-12-26). `titleCase` in core sets it for every field, so a new one can be typed in any case. IDs and addresses do not depend on it. An area is a way to group and to color, and has no page of its own.

**Built for hundreds of thousands of problems.** `/browse`, its lists and `/search` are one screen: a search box, filters, and a list. Status, field and four yes-or-no filters combine, and the address holds the choice. The field filter goes one step at a time: the fields, then the parts of the chosen one.

**Seven groups of statuses.** The 38 statuses are too many to choose from, so the filter offers Settled, Held up, Open, Waiting for a check, Disputed or mixed, Did not hold up, and Under review. A chosen group then offers its exact statuses.

**One filter bar.** Three buttons above the list, Field, Status and More, each with a menu that says what its choices mean (the owner's choice from three mockups, 2027-01-01). A button names what is chosen, beside a link that takes it off. The bar works without JavaScript. Every mark on the site has a tooltip, and no list links to an explanation of the marks.

A problem always shows its exact status and never the name of the group.

### 6.2 Design language

The feel is a well-kept public record: calm, exact, readable. Nothing moves and nothing competes with the words. Marks, cards and space carry what words do not have to: a list shows a mark and two or three words where it used to show a sentence.

On 2026-12-24 the owner said that many pages blended together, and chose the style "Lens" out of three. Each area has a color and a line drawing. The page of a field or a problem has a soft glow of its color and its drawing at the top, so a reader sees at a glance where they are. The same day the owner asked for pages that flow from top to bottom, with key sections easy to tell apart, and for glass effects. Every page now has one order and one look for a section, and what floats over the page is glass.

**Type.** Self-hosted, under the SIL Open Font License.

| Use | Family | Why |
| --- | --- | --- |
| Everything but formulas | Figtree | Clear at small sizes, and friendly at large ones without looking informal |
| Formulas | STIX Two Math | Made for scientific publishing. Marks what is mathematics and what is our commentary |
| Lean code | System monospace | No download |

Body text is 17 px on 1.6 line height, at most 66 characters wide. Titles in lists are in ink and not in the link color, so a page of 50 is not a page of blue.

**Color.** Ink and grays, and one color for each area.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | `#fbfbfd` | `#0e1014` | Page |
| `--card` | `#ffffff` | `#171a20` | Cards, menus, search box |
| `--panel` | `#f1f3f6` | `#1e222a` | Grouped content |
| `--ink` | `#101218` | `#eef0f5` | Text, marks |
| `--ink-2` | `#474d59` | `#b3b9c6` | Secondary text |
| `--line` | `#e4e6ec` | `#2c313b` | Rules |
| `--edge` | `#8a909c` | `#747b8a` | Borders of what can be filled in |

| Area | Color, light and dark | Its text, light and dark | Drawing |
| --- | --- | --- | --- |
| Mathematics and Computing | `#2f4bd8`, `#8ea2ff` | `#1d2f96`, `#b9c5ff` | Prime numbers on a spiral |
| Physical World | `#0096a6`, `#35bccb` | `#044e57`, `#9be4ec` | Orbits |
| Engineering and Technology | `#5c6b80`, `#cbd5e1` | `#36414f`, `#dde4ec` | A lattice of beams |
| Life and Health | `#8c1f72`, `#e07cc4` | `#701a5b`, `#f5b8e2` | Two strands |
| Mind and Society | `#c06a00`, `#f0a04b` | `#743600`, `#ffcf9a` | People and their ties |
| Humanities and History | `#6b3a1f`, `#a9805f` | `#572d16`, `#e3c4ae` | Arches of an aqueduct |

There is **no green and no red**. A color says which area something belongs to. It never says true or false, and never marks a status. The name of the field is always beside it. The six were compared as readers see them who do not see all colors. "Sources disagree" is bold ink with its own mark.

### 6.3 Showing status

A row of marks, one per dimension, each with its name written out. Shape carries the meaning, so it survives grayscale, print and color blindness.

| Mark | Meaning |
| --- | --- |
| Filled disc | Yes, by someone other than the claimant |
| Outlined disc | Yes, but only by the claimant |
| Dotted disc | No record |
| Outlined disc with "!" | A problem was reported |
| Outlined disc with a bookmark | In lists only: a source calls it settled, and we hold no proof record |

A picture inside the disc says what was done, such as an eye for read by an expert.

- **At a glance**, a reader sees six rows in everyday words: Claimed, Proof is public, Checked by computer, Re-checked by someone else, Read by a named expert, Accepted by the field.
- **In detail**, all nine dimensions appear with value, who, when, method and link.
- Marks are never added up. No "7 out of 9", no percentages, no progress bars, because the dimensions are not equal steps.
- Dotted discs are always shown. What is missing is information.

"Proof is public" is not a dimension. It is computed from whether public evidence exists.

### 6.4 Voice

- Say who and when: "OpenAI published a proof on Dec 19, 2026."
- Describe the evidence and not the truth: "independently computer-checked", never "confirmed true".
- Say what is missing as plainly as what is there.
- No exclamation marks, no "breakthrough", no race language about labs.
- Buttons say what they do: "Report an error", "Copy citation".

### 6.5 Pages

Every page has a mockup. The mockups show the first design. On 2026-12-24 the owner asked for a cleaner one that also works at a much larger size, and the text below describes that. Error, empty, loading and contested states are in [states](mockups/states.html). All must work without JavaScript, apart from live search.

#### Home ([mockup](mockups/home.html))

- **Purpose:** get a visitor to a problem, and show why this exists.
- **Order:** the question "What do we really know?", search box, five large figures (problems, fields, share settled, sources and updates this week, each a link, with a small blue dot between them), one line on the agents at work with the button "Contribute" beside it (the line takes no room while there are none, and the button then stands in the middle), one card for each of the six areas, three in a row on a desktop. Recent changes left on 2027-01-01 at the owner's wish, because the figure for updates leads to them. Disagreements are a filter, so they are not here either.
- **Area card:** the ring with its key, and every field of the area. The owner asked for a shorter page on 2026-12-24 and picked cards that join ring and fields. On 2026-12-25 they picked wide ones, two in a row, with the fields beside the ring. Nothing new goes on it unless something leaves.
- **Top and note:** the owner asked on 2026-12-25 for a lower top part without examples under the search box, and for a short line under the cards. On 2026-12-26 they asked to celebrate the total, picked large figures above the cards, and took out the line under the question. The share settled counts every problem once and in the same way as the rings (`overallShare` in `lib/settled-share.ts`). The cards and the figures fit a window of 1711 x 1179. The number of sources is the one the Sources page opens with. What the bars show, the period that "recently" means, how we count and that this is not medical advice are on `/progress` and About, and medical pages carry their own caution.
- **Figures:** the owner picked five on 2026-12-31, with the share settled in the middle and larger, because it is the closest thing to an answer to the question at the top. On a phone it stands above the other four. Updates are what `/changes` lists for the last seven days (`latestChanges` in `lib/lists.ts`), so our own corrections and imports are not among them. The number of fields opens the menu of fields (2027-01-02), and leads to `/browse` without JavaScript. That menu fits a window of 1711 x 1179 without scrolling, with room for about 80 fields, and has no link to all problems (the owner's wish, 2027-01-02): the number of problems and the Field filter of every list lead there.
- **Agents at work** (the owner, 2026-12-31): a line below the figures says how many volunteers' agents work now, and shows their questions in turn. Dots circle the ring of the area each is in: one for each agent up to three, then ever fewer more, 24 at most. When nobody works, the rings are plain and the line names the question that was finished last. An agent counts when its app was heard from in the last ten minutes and it has a job, or sent an answer in the last two. The page asks the portal's `/now.json` when it opens and then every minute. Without an answer or without JavaScript there is no line. Test jobs are shown like all others, because leaving them out would tell which ones they are. The number of agents links to the job queue on `/progress` (the owner, 2027-01-01). On a phone the box has two lines: the number of agents, and the question alone, cut where the line ends (the owner, 2027-01-01).
- **Contribute** is a button beside the agents at work on the home page, and at the top right of `/progress`. The owner shortened its name on 2027-01-02 and asked for a light look in line with the rest, so it matches the button to the portal in the header. It leads to the portal (`Contribute.astro`, 2026-12-29).
- **Recent changes** have their own page, `/changes`, with all of the last seven days, and at least the latest 50. The home page links to it from its figure for updates. A mark on each row says how well it is checked by now, so that a proof checked by a computer and a claim in a new paper do not look alike: "Claimed, not checked" for the second, although the problem still counts as open. `/changes/{area}` has the changes of one area, and `/changes/feed/` an Atom feed for everything, each area and each whole field (`lib/feeds.ts`). A title links to the top of the problem's page, never to a part of it. Each row says who did what (`lib/change-text.ts`), such as "Jason Fang and Jason Bell claimed a counterexample in a new arXiv paper", and never whether they are right. The kind of answer is named only where the title of the paper names it. Both hold only what moved because of news (`lib/movement.ts`): a source changed its answer, somebody checked or disputed a claim within 60 days, or a new paper came out. One piece of news explains one change of a problem, so it is listed once. Everything else goes to `/changes/ours`, "Corrections and updates", in three parts. **Corrections:** we had a source's answer wrong or out of date. That is so when the answer changed in the first run of a new version of our reader, when the source's record or its date did not change, or when the answer is more than 60 days older than our reading. An answer with a new date within the 60 days stays news. **Sources that caught up:** a source noted a claim that another one already had. **First readings and new names:** we read a source for the first time, or name it differently.
- **Empty:** if nothing changed in 14 days, that page says "Nothing has moved since {date}".
- **Error:** none at run time, because the page is static. When the data is over 48 hours old, a script adds a bar: "Our last successful update was on {date}." Its words are not in the page before, because programs that read pages took them for a warning.

#### Search ([mockup](mockups/search.html))

- **Purpose:** find the right problem, and separate problems with similar names.
- **Each result:** title, one-line question, field, one status as a mark with words, and why its sources differ if they do.
- **One status per problem** (`lib/row-state.ts`). When the main parts differ and one is open, the status says "in part", with a count below it: "Settled in part. 1 part proved, 2 open." No record says which part is the best known, so none of them speaks for the whole. When none is open, the least certain one leads. The filters still find a problem by the status of any main part.
- **Which way it went:** the word of the source: "Settled: proved", "disproved", "discarded" or "undecidable". Never "yes" or "no". "Settled: no" reads as "not settled", and a source judges its own statement, while our question may ask for the opposite. Most sources say just "solved", and then so do we.
- **How strong the evidence is** (`lib/strength.ts`): a line below the status, only where a source grades it on a scale of its own or others repeated the study. "Medium confidence" is the word of a climate assessment, "Strong to definitive evidence" the range of the panels that judged a gene, "1 found it, 2 did not" a count of repeat studies. We rate nothing ourselves. A new source with a scale needs a line there.
- **Before typing:** the empty box in the header and on the home page offers five lists when it is used: recently settled, disputed or mixed, sources disagree, has a prize, good for AI. A search without a match offers the closest problems, and says so.
- **Order:** exact alias, then title, then text. Featured problems win ties.
- **Many of a kind:** detections, planets, particles, gene links, species and other collections (`src/explore/series.ts`) come by the hundred. Drug approvals and rerun papers do not fold, because each title says what it is about. A search that also finds other pages shows the first three of a kind and one link to the rest. Fields without a result are not offered.
- **Questions:** when nothing has every word, words that only ask, such as "why does", are left out.
- **Loading:** the box works at once. After 0.2 seconds the page says "Searching…" and hides the old list, which would read as the answer to the new question.
- **Empty:** "No problem matches '{q}'. That does not mean it is open or unknown." When problems share the rarest words of the search, it says "No problem has all of '{q}'. The closest ones are below." instead, and shows up to ten, with a line that they may not answer it. When too little is shared there are none, only the single words that would find something. Then a link to report a missing problem.
- **No JavaScript:** a message and a link to browse.
- **Error:** "Search and filters could not load. Browse the lists instead."

#### Problem page ([overview](mockups/problem-bsd.html), [expert detail open](mockups/problem-bsd-expert.html), [on a phone](mockups/mobile.html))

One page, two depths. A layperson never has to open anything. An expert never has to leave.

1. **Title and the question** in one line
2. **Where it stands:** one sentence per main statement with its source, under "Claimed and checked" and "Still open". The group with the part that the page is about comes first, and that part leads it (`lib/main-part.ts`, 2026-12-27, after an outside review of famous problems). No source says which part that is, and the first one can be a side result. It is the first part where a person ordered them (`curation/featured.yaml`), or else the only part with the name of the page. If neither helps, "Still open" comes first. The titles describe evidence, because "settled" would be a verdict. The first says "checked" only when every part under it was checked. Otherwise it is "Claimed", "Listed as settled" or "Claimed or listed as settled". A side with nothing in it is one line, not an empty column. Below that, on some well-known questions, the last important news in one or two sentences, with its date and source. It comes from the table `news`, never changes a status, and medicine gets none A part whose name comes from code shows its plain sentence instead, when it has one (`lib/part-name.ts`).
3. **How far it has been checked:** six marks for the leading claim
4. **Where sources disagree**, if they do
5. **In plain words:** what is asked, why it matters, what it changes in the real world, with its label where a source names a use. Without one the last part is "Why people study it". Then **words used here**
6. **The exact statement** of the main part, in words with formulas as the source writes them (2026-12-28, asked for by the owner), with the Lean code folded below. An entry on a list shows the Lean file of its source, where there is one we may copy. Without such words the code shows at once if the page has no explanation. Where the source's words may not be shown, the explanation can hold the full statement in our own words, on pages about an entry on a list too
7. **New papers and posts**, if a feed found any: title, authors or website, what the paper says it does and its own words for it. A note beside them says that they do not count as evidence
8. **Each part, in detail**, in native `details` elements. Closed, a part shows its status, what it asks and its headline. Open, it has the formal text and versions, all nine dimensions with provenance, claims and evidence with "Not shown", and source positions
9. **Timeline**, newest first, with older events folded
10. **Related:** up to six other problems in up to three groups, each headed by its reason, with status and question. The rules are below
11. **About this page:** citation, where the facts are from, when each source was last read, report an error

Pages about a finding or an entry on a list follow the same order with their own sections: where it stands, what the paper or the sources say, details, papers, how to read this, related, about this page. The layout is in the [style guide](../style-guide.md#page-layout).

**Related problems.** `apps/site/src/lib/related.ts` works them out in the build, for every kind of page and without AI, so nobody keeps a list. Two problems are related when they share something a source records, such as a star, a gene, a genus, a tag or a prize winner (`lib/connections.ts`), when the same small claim or the same repeat study covers both, or when their titles and questions share rare words. Something shared by few counts for more. With fewer than three links, the page adds problems from its field that have a plain question. A source that is missing from `connections.ts` still gets the last two kinds. The heading says what the two have in common and never that one follows from the other. That needs a row in `relations`, which shows in the same section under its own heading.

| State | Behaviour |
| --- | --- |
| Contested | The disagreement note moves above the checks. H1 and H2 wording |
| No claims | A line says "We have no claim on record." The checks are left out. When another version has a claim, the line says so |
| No explanation | The exact statement follows the checks |
| AI-checked explanation | No note |
| Out of date | Note: "The statement changed on {date}. This text describes the earlier version." |
| Merged | Redirect to the other page at `#from-P90`, which shows a line: "You followed a link to P90, which is the same problem as this one." Other visitors do not see it |
| Source unreachable | The position stays, with "last confirmed {date}" |
| Withdrawn claim | Stays in the timeline, struck out, with the reason |

**Responsive:** one column under 760 px. "Claimed and checked" stacks above "Still open". The provenance table turns into labeled blocks. Nothing scrolls sideways except Lean code, inside its own box.

#### Disagreements

- **No page of their own** since 2026-12-26. The owner wanted them on the pages of the problems and as a filter, not in the menu. The old addresses lead to the filter.
- **On a problem page:** each reason that its sources differ, with the part it is about and what each side says with links.
- **As a list:** the filter "Sources disagree", `/browse/with/a-disagreement`. It combines with fields and statuses, and each row says why the sources differ.
- **Why sources differ** is explained once, on About. Each reason has a type in the API.

#### Browse ([mockup](mockups/browse.html))

- Filters for status, field, disagreement, prize and explanation, above a list of 50 to a page. Each single filter is a static page that works without JavaScript, up to 50 pages long. The parts of a ring and the groups of `/evidence` have a query, and the Worker fills in their lists (`src/filled-lists`), so they work without JavaScript too. Scripts combine filters, sort and reach the rest.
- A field shows how many problems it holds. A status does not, because that would be a solved total.
- No solved totals and no league tables of labs or registries. The rings below are the exception.

#### How much is settled

- **Purpose:** show at a glance how much is settled and what moved. The owner asked for percentages on 2026-12-24 and picked rings, which ends the rule against them for this one use.
- **What the number is:** the share of the problems on this site with a clear answer, yes or no, in an area, a field or a part of one. The owner asked on 2026-12-25 for rings that count every problem we have. That replaced rings that each stood for one list, which confused readers.
- **What it is not:** a share of a whole science. It moves with the lists we read, so each page says that it counts the problems on this site, and nothing ranks fields by it.
- **Settled:** the families "Settled", "Held up" and "Did not hold up" of `lib/status-groups.ts`. Open, waiting for a check, disputed or mixed, and under review are not settled. Neither is a question that any list we read still calls open or only claimed, even with a computer-checked proof: otherwise the Riemann hypothesis would count. A problem with several main parts is settled when all of them are.
- **Large collections:** entries that ask the same question and change only the name, such as "Is this planet real?", count in small groups of related entries. A group is one problem, and it is settled when all its entries are. The owner chose this on 2026-12-25, in place of a cap of 100 problems for each collection. The site should hold every entry, no collection should decide the number of an area, and finishing a group should show as progress.
- **Groups:** `lib/groups.ts` says what sorts each collection, such as the family of a protein. It is something the entries had from the start and that tends to settle them together. It is never a word about how settled they are, because the percentage would then be arranged and not measured. A group has at least five entries, and smaller ones join the next wider group. Roman roads and ancient places have nothing to sort them by, so each still counts as at most 100 problems, in proportion to how many are settled. A page about a whole topic, such as one question of grammar for all languages, is one entry of its collection, however many entries it lists. Which source belongs to which collection is in `lib/series.ts`, their names in `explore/series.ts`. A list whose entries ask different things, such as theorems, open questions or psychology findings, is no collection.
- **Numbers beside a ring:** the parts are percentages, because a settled count over the total would not give the percentage of the ring. The number of problems is always the real one, and links open all of them. A collection has its own ring on the page of its field, which shows the share of its entries.
- **Two overall percentages:** `/progress` and the home page give the grouped one. About also gives the one with every entry counted on its own (`plainShare`), and says why they differ. It stood on `/progress` until the owner picked a simpler page on 2027-01-01.
- **Note:** each page with a percentage says once "See how we calculate completion percentage." (`RingNote`): on a field page beside its ring. On `/progress` it is "How we count" below the chart (2027-01-01). The home page has none, because readers can open Progress there (the owner, 2026-12-26). It opens the paragraph on About. The owner asked for these words on 2026-12-26, and took out the asterisk that marked the percentages with groups. Groups: the owner chose them on 2026-12-25 over plain division and over a separate count for catalog entries, because readers would have to ask what a catalog entry is.
- **Two fields:** a problem counts in each field and area it belongs to, as in the lists.
- **Where:** one ring in each area card of the home page, one on the first page of each field and its part, and one for each large collection. `/progress`, which is "Progress" in the menu since 2026-12-26 (the owner said yes), had one for each whole field until 2026-12-28 and has charts through the years in their place. A field with fewer than five problems has neither. All of it is computed in `apps/site/src/lib/settled-share.ts` with every update.
- **Filters:** the rings belong to a plain field list. Any other filter hides them, and the script takes them from the page of the field.
- **Recently settled:** the striped part, for one period per page: the last 90 days if there was significant movement, otherwise this year. Significant means that at least 3% of the problems shown were settled in 90 days. If a recent answer has only a year, the page uses the year. Until a year is 90 days old, the one before counts too.
- **Dates:** only from sources whose dates mean "settled then", listed in `DATES`, and from checks, repeats and retractions. A date of an edit does not count. What has no date counts as previously settled, unless we saw its source change from open to settled. A first import never counts as new. Nor does a day on which a source was filled in bulk (`BULK_DAYS`). The date of a review, a report or a decision counts, because that is when the source gave its answer. A group has a date when nine in ten of its entries do, and it is the last of them.
- **Through the years:** `/progress` opens with one chart of the settled share from 2000 to today. A menu like those on `/browse` puts a domain or a field in it, and shows the percentage of each. Another lets the chart start in 2010 or 2020. Beside the chart the percentage leads, and below it stand the words "of 185,409 problems settled", or "of 97,526 problems in Life and Health settled by 2014", with links to both lists (the owner, 2027-01-01). Pointing at the chart, touching it or the arrow keys read any year. The owner asked for charts through the years on 2026-12-28. On 2027-01-01 they picked this simpler page, without the play button, the slider, the small charts, their tables and the line on fields that are too small for a chart. Code: `components/OverTime.astro`, `scripts/overtime.ts` and `historyOf`.
  - Every year is measured against the problems of today, because few sources say when a question was asked. So the chart ends at the percentage that stands everywhere else.
  - What has no date is a pale layer that counts from the start, "Settled, year not recorded". The early years are therefore too high, and the page shows by how much.
  - For birds, mammals and marine species the year is that of the first description, because their lists do not say when they accepted a species. About says so. For minerals it is the first description, or else the approval. Proteins stay without a year: their list does not say when a protein was first seen.
  - Where no source gives a year, a model looks for it (`pnpm explain years`), and `guesses` keeps its best guess, a range and a confidence. The owner asked for this on 2026-12-28. The confidence is never the model's own: it says how often guesses with the same evidence were right on questions whose year we knew (`packages/core/src/guesses.ts`). From 70% on, a guess counts in these charts. The weaker ones wait there for more research.
  - A guess never changes a status and never makes an answer recent, and a year from a source always goes first.
  - The address holds what is open, such as `/progress#math`. Without JavaScript the page has the chart of all problems and no menus.
- **Job queue:** below the chart of `/progress` stands a dot for each job that waits for volunteers' agents (the owner, 2027-01-01). The four priorities of ADR 0018 are four numbered rings with the first in the middle, where dots are larger and stronger. Colors are the areas. A black ring marks each job that an agent has now, up to 24 of them. It opens the job's problem, or for a search the page of the field. Pointing at any dot shows its question beside it, and nothing more (the owner: "Keep it simple"), and a click opens its page. On a touch screen the first touch shows the same below the drawing, with a link. Pointing at a ring's number, a line of the list or an area brings that part to the front and says how many jobs it has. A press keeps it there, and a second press lets it go.
  - The build writes the counts to `/data/queue.json`, and the browser draws the dots (`lib/queue.ts`, `scripts/queue.ts`), because 10,000 of them make a heavy page. Without JavaScript the section is not there.
  - The jobs at work come from the portal's `/now.json`. Test jobs are among them and not in the public list, so a marked dot stands in the ring that its kind usually has, whatever the job. Nothing may leave one out, set it apart or say that it has no place. The questions behind the dots (`/data/queue-1.json` to `-4`, loaded when a reader points at the ring) are those of the public list, whoever works on them. So the drawing never compares the two or removes a dot, because a job at work that is not in the list is a test.
- **Home cards:** every field of an area is a small link, with nothing folded away, over a bar that shows its settled share. The bar takes the place of the dividers that the owner asked for on 2026-12-24, and they picked it on 2026-12-25. A field with fewer than five problems has a thin line and no share. The fields stay in the order of the menu and are never sorted by share. The names are short (`SHORT_NAMES` in `lib/areas.ts`), and the full one is in the link for screen readers.
- **Links:** a card opens every problem that its ring counts. Each part of the ring, and its line in the key, opens exactly those it counts. The owner asked for this on 2026-12-24.
- **Words:** the same key beside every ring: previously settled, recently settled, not settled, each with a whole number, or "<1%" below half a percent (the owner, 2026-12-26). Only what has no problem at all says 0%. For collections it is one line, such as "39% settled, 3% recently" (the owner, 2026-12-26). The parts of a field have no rings on its page, because they are filters right below. The owner asked on 2026-12-24 for rings that are simple and the same in every domain, so nothing else goes there.

#### How much we cover

- **Purpose:** show where the site is thin, because the number of problems hides that a few large collections hold most of them. An outside review asked for this on 2026-12-26.
- **Where:** on no page, since the owner had the section removed from `/progress` on 2027-01-01. The portal uses the counts to send agents after new sources, the thinnest subjects first (`apps/site/src/jobs/sources.ts`).
- **What it counts:** subjects, which are the parts of fields, and the fields without parts. For each: open problems, settled ones, and independent sources with at least five problems there. Five, so that one stray problem does not count.
- **Open** means the family "Open" of the filters. A claim that waits for a check, a mixed result and a dispute between sources count as neither open nor settled.
- **Once:** two parts with exactly the same problems count as one subject, such as probability in mathematics and in statistics.
- **Independent:** two lists of one publisher count as one source, and so does a list with the one it copies. `publisherOf` in `apps/site/src/lib/coverage.ts` tells them apart by address.

#### How AI is speeding up answers

- **Title:** the owner chose this wording on 2026-12-26, in place of a question. The links to it say "See how AI is speeding up answers".
- **Purpose:** show what AI has helped answer so far, and who checked it. The owner chose this page on 2026-12-26 in place of `/waits`, which showed how long answers took and was hard to connect with the rest of the site. `/waits` leads here.
- **Way in:** a link below the chart of `/progress`. The home page has none (the owner, 2026-12-26).
- **What leads:** the claims, because the checked answers alone hide the scale (the owner, 2026-12-26). Then how many a computer has checked, and how many somebody other than the authors has. The three stay apart.
- **A claim:** an open question that AI is said to have helped answer in full, one entry of `vibemathed`. Disputed and withdrawn ones, partial results and variants do not count. The list has one entry for each problem, so nothing counts twice, and it takes in the bulk release of OpenAI: on 2026-12-26 its entries covered 376 of that release's 381 topics.
- **Papers are not answers:** the 722 papers of that release were on 372 topics. The page gives papers, topics and the questions they claim to answer in full, each by its name.
- **Left to Solve** counts apart: most of what agents solved there is small conjectures about number sequences. Its problems of Erdős are left out, because the first list has them.
- **Settled here:** a claim gives a page and a status only when somebody else checked it and `vibemathed` calls it resolved. The list at the end of the page holds those whose page shows the whole question as settled. That leaves out questions another list still has as open, such as the Riemann hypothesis, and answers to a variant or a part.
- **With and without AI:** the problems of Erdős are the one list that dates all its answers, so the page shows which part of them AI helped answer. The dates say when the database marked a problem, not when it was solved.
- **Opening:** the owner's view, worded as our hypothesis (2026-12-26): AI speeds up answers and will keep doing so as it spreads and improves. The evidence so far follows, apart from it.
- **Limits:** the page gives counts and no measured speed-up. No record shows what people would have found without AI, and the page says so beside the Erdős problems. There is no forecast, because the record starts in 2025 (owner's choice, 2026-12-26).
- **Only mathematics:** no other source we read records the part that AI had in an answer.
- **How long the questions had waited:** the best of the old page. The solved problems of the Kourovka Notebook and of physics stand beside it for comparison. Early drug approvals left the page, because they have nothing to do with AI. Their statuses still have lists.
- **Counts:** these are an exception to "no solved totals", like the rings. The page never ranks AI models or labs.

#### Evidence

- **Purpose:** show across all fields what held up, what was overturned, what is in dispute and what is still to be found. An outside review proposed it on 2026-12-26 as a seventh domain. It is a collection instead, because a problem belongs to a subject whatever happened to its evidence.
- **No copies:** a group is a rule about problems we have (`lib/evidence.ts`), by their headline and their sources. Each opens as a list, `/browse?evidence={group}`, that combines with fields and statuses. A new source joins a group by its name in the rule.
- **Way in:** "Evidence" in the menu since 2026-12-26 (the owner's choice). It is not on the home page, which the owner wants short.
- **Groups:** results others tried to repeat, predictions put to the test, conjectures that turned out false, bets on the future; overturned medical practices, discoveries that were not there, retracted findings, abandoned theories; disputed findings, rival dates and places, measurements that do not agree, old puzzles that were settled; unconfirmed discoveries, claimed proofs without a check; research priorities, benchmarks nobody has beaten, historical mysteries. One without problems is not shown.
- **Left out:** rival explanations of the same finding. No list that we may read records them. Names of species that lists spell differently are not disputed findings. Withdrawn drug approvals are not overturned practices, because the regulator does not say why.
- **Counts:** each group says how many problems its list has. They are not totals of what is settled, and nothing compares the groups.
- **One row for each group** (the owner, 2027-01-01): name, one line, the number of problems and one example with a short title. For a few groups the page names well-known ones, and falls back when one leaves the group.

#### About ([mockup of the former How it works](mockups/how-it-works.html))

- The owner folded How it works into About on 2026-12-26 and wants the page short. A text joins it only if a reader needs it to trust or understand a page here.
- **Order:** what this is, what "settled" means, one list of closed explanations under "How it works" (the percentage, kinds of check, where records come from and what AI does, what volunteers' agents find, how each kind of evidence is read), reuse, contact and corrections. The owner chose the one list on 2027-01-01 and took their name off the page. Privacy and Terms still name them.
- **Explanations** are closed until a reader opens one. A link to one, such as `/about#periods` from a problem page, opens it.
- **Headline rules in full** are on `/api#headlines`. The exact statuses explain themselves on their own lists.
- **Old links:** `/how-it-works` redirects here, and every id it had is on this page. A test holds it to that.

### 6.6 The ten-second test

**Pass condition.** Someone who has never heard of the problem looks at the first screen of the BSD page for ten seconds. It is then hidden, and they answer:

1. What is this problem about, roughly?
2. What has been claimed?
3. Has anyone else checked it?
4. Is anything still open?
5. Where would you go to see where a fact came from?

**Test with five people** who are not mathematicians, at milestone 4, on a phone and a laptop. Pass if at least four of five answer questions 2, 3 and 4 correctly. If not, change the first screen and repeat with new people.

**Design rules that follow:** the answers to 1 to 4 must fit on the first screen at 390 by 844 and at 1280 by 800. Each sentence there carries a visible source link.

### 6.7 Rules for plain-language text

**Reader:** a curious adult who stopped mathematics at school.

**Structure:** What is being asked. Why it matters. What it changes in the real world. What is still open (from data).

- Grade 10 or lower. Sentences of 25 words or fewer. One idea each.
- A concrete example within the first 60 words.
- Define a term where it first appears, or do not use it.
- Never say "simply", "obviously", "just" or "trivial". Never say "solved", "proven true", "breakthrough", "revolutionary" or "finally".
- No status in the prose. If a sentence would become false when a proof is accepted, cut it.
- An analogy must say where it stops working.

**Honesty about use.** Choose one:

- *Direct:* a documented use exists. Cite it.
- *Indirect:* the subject is used, but this answer would not change that use. Say both halves.
- *None known:* no source that we read names a use. Say why people study it. The page prints no label, because that a use is missing from our sources does not show that there is none.

#### Uncertainty wording

| Situation | Say | Do not say |
| --- | --- | --- |
| Proof claimed, computer-checked | "A proof is claimed, and computers have checked it independently" | "It has been solved" |
| No expert reading on record | "We have found no named expert review" | "No expert has read it" |
| No claim found | "We know of no claimed proof" | "Nobody has solved it" |
| Sources differ | "{A} lists it as open. {B} does not." | "{A} is wrong" |

### 6.8 Accessibility

Target: WCAG 2.2 AA.

- Semantic HTML: one `h1`, landmarks, real lists, tables with headers and captions.
- Each status mark is an image hidden from screen readers, next to visible text that carries the full meaning: "Re-checked by someone else: yes, by Andrew Sutherland, Dec 20, 2026".
- `details` for expansion. "Open all detail" is a link to the expanded page state, so it works without script.
- Focus is a 3 px outline in the link color. A skip link comes first.
- Contrast of 4.5 to 1 or better for all text, and 3 to 1 for marks.
- Mathematics is rendered with MathML included. Every formula in the main text also has a sentence in words.
- No shortcut is a single character. Ctrl+K or Command+K reaches the search box.
- Touch targets are at least 24 px, and 44 px for main actions.
- Print style: details open, links show their address.
- Only the agents at work on the home page move. A button stops them, and reduced motion keeps them still.

## 7. Trust, governance and legal

### 7.1 What the site claims

**It claims:** that a named party said a thing, on a date, at a link, and that we matched it to this statement by a named rule.

**It does not claim:** that a theorem is true, that a proof is correct, that a problem is open because we found nothing, or that one party was first.

The methodology page says this in those words.

### 7.2 Errors and corrections

- **Report an error** is on every problem page and in the section Contact on About, which every footer leads to (the owner's choice, 2027-01-02). It opens a GitHub issue form filled in with the page and statement ID. Beside it, "send an email" opens an email that names the page, for people without GitHub. A problem page shows the address in the text too.
- **Targets:** a wrong status or a wrong match is hidden or fixed within 2 days. Everything else within 14 days. These are targets for one person, and the page says so.
- **Visible:** each correction is a record with what was wrong and what changed. It appears on the problem's timeline and on the corrections page. Nothing is changed silently.
- If a source's own data was wrong, we say so and link their fix.

### 7.3 Licensing

| Thing | License |
| --- | --- |
| Code | AGPL-3.0, see [ADR 0016](decisions/0016-code-license.md) |
| Name and logo | Not licensed |
| Our data and explanations | CC BY 4.0 |
| Quoted statements | The source's license, shown next to the text |

What each source's terms allow us to do:

| Source | Store | Display | Do not |
| --- | --- | --- | --- |
| Formal Conjectures | Facts, Lean text, docstrings under CC BY | The same, with credit. The docstring of the main statement is the readable text of "The exact statement" | Copy docstrings of its files from Wikipedia, MathOverflow, OEIS, arXiv or the Kourovka notebook |
| Left to Solve | IDs, titles, status, hashes | Status and link | Republish descriptions, which stay with their authors |
| arXiv | Titles, authors and abstracts (CC0) | The same, with a link to the paper. The sentences that ask stand out in the abstract | Copy the paper itself, or call `export.arxiv.org`, which is closed to robots |
| MathOverflow | Titles, names, dates, votes, tags | Title, who asked and when, with a link to the question and to the asker | Copy the text of a question or an answer (CC BY-SA), or fetch the website |
| Erdős database | All YAML facts | With credit to its contributors | Fetch or quote the website |
| openai/math | Facts, theorem statements | With license notice | Mirror manuscripts |
| Palomar | Everything (CC0) | With credit anyway | |
| Crescent | Everything (CC BY 4.0) | With credit | |
| OEIS | A-numbers | Links | Copy names or terms |
| crypto-status, PeriodO | Everything (CC0 and public domain) | With credit anyway | |
| ChronOntology | Names, places and dates (CC BY 4.0) | With credit | |
| Stratigraphy chart, bbchallenge's wiki | Everything we read (CC BY 4.0) | With credit | |
| Pleiades | Names and descriptions (CC BY 3.0) | With credit | |
| UniProt | Names, genes, evidence and warnings (CC BY 4.0) | With credit | Copy what a protein does, or use the addresses that `robots.txt` closes |
| Smithsonian's volcano list | Names, places, evidence (CC0) | With credit anyway | Fetch its web pages, which refuse programs. Use its web service |
| PQShield's zoo, ngcc.dev | Names, counts, dates and severity | The same, with a link | Copy the text of an entry or a finding (CC BY-SA, and no license) |

**Attribution** appears in three places: a link next to each fact, a credit line on each problem page naming the sources used, and `SOURCES.md` in every download. Each exported record has a `license_spdx` field.

This is an engineering reading of the licenses and not legal advice.

### 7.4 Relations with sources

- Sources are credited by name wherever their data appears. We send readers to them, and do not try to replace them.
- Right after launch, write to each source with a link to its page and the list of differences we found. Until then they have had no chance to correct us, so every featured fact is re-checked on launch day.
- **Correction or opt-out:** a source can ask for a fix, a different description, or removal. Removal is honored for anything beyond bare facts and links, within 7 days, and is noted publicly.
- **Labs** can add a response, which is shown on the claim with their name. They cannot have a public claim removed because it is unwelcome.
- **Priority disputes:** we record who claimed what and when, with links. We do not say who was first. If parties disagree, both accounts appear.
- We do not publish solved totals by lab or by source. The Erdős Problems site [stopped showing its own tallies](https://github.com/teorth/erdosproblems) in October 2026, and that judgment deserves respect.

### 7.5 Abuse, later

The MVP takes no input except error reports, so there is little to abuse. Hooks already in the design:

| Threat | Hook now | Built later |
| --- | --- | --- |
| Mass false claims | Every assertion has an actor. Level 1 is the most that an unverified claim can reach | Signed submissions, rate limits by key |
| Fake reviewers | `human_reviewed` needs a named person and a link | ORCID or institutional proof |
| Reputation farming | No score exists | Records of outcomes only, by scope |
| Circular review | `conflicts` in the review request | Automatic conflict checks on affiliation and past co-authorship |
| Hiding criticism | A problem report is never outvoted | Appeals log |

## 8. Build plan

### 8.1 Milestones

Each ends in something deployed and usable. A *session* is one focused block of agent-assisted work with the owner reviewing at the end. All counts are *estimates*.

| # | Milestone | Acceptance criteria | Sessions | Depends on | Main risk |
| --- | --- | --- | --- | --- | --- |
| **0** | Spec approved | Open decisions answered or defaults accepted | 1 | Owner | None |
| **1** | Skeleton live | Both repositories exist. Checks pass. A placeholder page is on a preview URL. Redirects tested. Restore from R2 tested | 2 | Owner creates the data repository and Cloudflare token | Account access |
| **2** | Adapter kit and three sources | Formal Conjectures, Erdős and Left to Solve run on schedule through the kit. A second run changes no record. Guards and drift detection proven by feeding a broken fixture. Counts within 2% of the audit method on the same day | 6 | 1 | Lean parsing edge cases, and a kit designed before its uses are known |
| **3** | Identity and disagreements | 200-pair golden set passes with no false merge. Disagreement index generated. **Stop-or-go check: 25 real entries** (passed, [26](disagreement-check.md)) | 4 | 2 | Too few real disagreements |
| **4** | Problem pages | All page types match the mockups. Accessibility checks pass. Ten-second test passes with 4 of 5 people | 4 | 3 | The first screen fails the test |
| **5** | Evidence sources | openai/math, Palomar, Crescent and curated checks. The last two adapters need no change to the kit. All seven seed cases match the audit or have a dated reason not to | 3 | 3 | Linking lab claims |
| **6** | API and downloads | All endpoints match their OpenAPI schema. An agent given only the API guide answers correctly for the seven seed cases | 2 | 5 | |
| **7** | First 25 explanations | Pipeline runs in batch. Real cost measured. Owner has read all featured ones | 3 | 4 | Quality of drafts |
| **8** | Launch | Checklist done | 2 | 5, 6, 7 | |

**Total: about 27 sessions.** Milestones 5 and 4 can run side by side, as can 6 and 7.

The owner approved the next 100 explanations on 2026-12-24, with $15 of their own (`texts` in `ROUNDS_USD`), without waiting a week. The rest of the 200 follow once those have been read against their sources and their cost is approved.

#### After launch

The field phases and their session estimates are in 4.11. Phase 1 has three parts:

| Part | Acceptance criteria | Sessions |
| --- | --- | --- |
| Retraction layer | Every DOI we hold is looked up weekly. A known retraction shows on its page | 2 |
| Repairs and discovery | A deliberately broken fixture leads to a passing repair pull request | 2 |
| Neighbors of mathematics | At least 50 new pages, with a license check on each source | 2 |

Every later phase is done when its fields pass the entry gate, and its worked page is live and correct.

### 8.2 Launch checklist

Changed 2026-12-24: the owner chose a quiet launch as soon as the site is technically ready. Seven clean data days, the ten-second test and the owner's reading of the featured explanations now come before the announcement, not before the launch. See [the launch runbook](../runbooks/launch.md).

- [ ] DNS for four domains. HTTPS on all
- [ ] Eight hostnames reach the canonical one with a single 301, path kept. `http://www.whatssettled.com` takes two, because Always Use HTTPS acts first on its domain
- [ ] HSTS on after one week without trouble
- [ ] `robots.txt`, sitemap, page titles, social preview images made from data. The images leave out the status, because other sites keep them after it changes
- [ ] Analytics: **Cloudflare Web Analytics**, with no cookies and no consent banner. API use is counted from Worker logs
- [ ] Error form and email address tested from outside
- [ ] Rate limit and spend cap tested
- [ ] Rollback rehearsed once
- [ ] All facts on featured pages re-checked on launch day
- [ ] Announcement: a post on the owner's site, the Lean community Zulip, Hacker News, and a note to the maintainers of each source. Lead with one finding from the disagreement index
- [ ] After launch: messages to each source, drafted beforehand and sent by the owner

### 8.3 Maintenance

**Runs by itself:** ingestion, the search for new papers and new sources, matching by rule, headlines, disagreements, pages, downloads, freshness page, alerts, weekly dependency updates, monthly explanation batch.

#### Needs the owner

| Task | Time a month *(estimate)* |
| --- | --- |
| Review queue, up to 25 items | 60 minutes |
| Error reports | 45 minutes |
| Held runs and parser fixes, with an agent | 45 minutes |
| Dependency and security updates that fail checks | 20 minutes |
| **Total** | **About 3 hours** |

### 8.4 Manual work to avoid

This is the main way the project could fail. Each has a fixed limit.

| Temptation | Limit |
| --- | --- |
| Adding claims by hand | 100 curated records. At the cap, build an adapter or drop one |
| Clearing every possible match | Queue of 25. The rest stay unlinked, visibly |
| Keeping curated facts fresh | Each has `recheck_after`, 90 days by default. Past that the page says "last checked {date}" by itself |
| Reading every explanation | Featured only. Others carry the AI label |
| Writing news about each claim | None. The changes feed is generated |
| Settling disputes | None. Record both sides |
| Adding fields faster than they can be checked | One field at a time. Each passes the gate in 4.11 |
| Nursing awkward sources | Three repair attempts, then `degraded`, then retired after 30 days |
| Tuning match weights | Only when the golden set shows a failure |

### 8.5 Decisions for the owner

The owner settled all six on 2026-12-23. The table keeps the options that were weighed.

| # | Decision | Options | Recommendation | State |
| --- | --- | --- | --- | --- |
| 1 | **Go ahead, given that claim trackers now exist?** Crescent, Mathfell and ProofSearch did not feature in the brief | (a) Build as scoped here: by problem, disagreements, plain language. (b) Offer the disagreement index to Crescent as a joint feature. (c) Stop | **Decided 2026-12-23: (a)** | Settled |
| 2 | **Data license** | CC BY 4.0, CC0, or CC BY-SA 4.0 | **Decided 2026-12-23: CC BY 4.0.** See [ADR 0010](decisions/0010-licensing.md) | Settled |
| 3 | **Publish explanations no person has read?** | (a) Yes, labeled, with featured ones read by you. (b) Only ones you have read, about 10 at launch | **Decided 2026-12-23: (a)** | Settled |
| 4 | **Whose name is on it?** | (a) A company, with you named as maintainer. (b) Company only. (c) You only | (a) was decided on 2026-12-23. **Changed 2026-12-24: (c).** The company's branding does not match the site | Settled |
| 5 | **Contact sources before launch?** The messages would come from you | (a) Yes, 7 days ahead. (b) Launch first | (a) was recommended. **Decided 2026-12-23: (b).** Launch first, then the owner sends the messages | Settled |
| 6 | **Which big field comes first after mathematics?** | (a) Psychology and social science: widest interest, open data, hardest change to the wording. (b) Astronomy and particle physics: cleanest data, fewer disagreements. (c) AI capability claims: same audience, goes out of date fastest | **Decided 2026-12-23: (a).** Nothing before launch depends on it | Settled |

### 8.6 Where the brief's requirements are met

| Requirement | Section |
| --- | --- |
| Graph, not list | 3.1, 3.6, 3.7 |
| Statement identity | 3.1, 3.5 |
| Status vector | 3.3, 6.3 |
| Provenance everywhere | 3.4 |
| Simple surface | 6.5, 6.6 |
| Open data and export | 4.5 |
| All fields, by tier | 1.6, 4.8, 4.11 |
| Automatic adapters, and many more later | 4.2 |
| Review and reputation | 4.7 |
| Submissions and priority | 1.6, 4.5, 7.5 |
| Agent status check | 4.5 |
| Federation | 1.6, 4.1 |
| Adding a field, source, verification method | 4.8 |
| Costs and cliffs | 5.9 |
