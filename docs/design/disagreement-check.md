# The 25-disagreement check

The plan has one early stop: if fewer than 25 disagreements between the lists
survive a check by hand, the main idea is wrong (SPEC 1.5). This is that check,
done by Claude on 2026-12-24 with the sources as they stood that day.

**Result: go.** 26 disagreements survived a check against evidence outside
the source that calls the problem settled, or against both lists' own dated entries.
We stopped there. The full index has 258 statements with a disagreement, and
many of the ones we did not look up also cite a paper or a public proof.

## What the index holds

| Kind | Statements | What it means |
|---|---|---|
| Open against settled | 174 | One list says open, and another says settled on its own account |
| Proof waiting for a reader | 74 and no conflict | The Erdős database links a Lean proof and keeps the problem open until a person has read it. Another list counts it as solved |
| Out-of-date copy | 10 and nothing else | Left to Solve still shows the older status it copied from Formal Conjectures |

Only the first kind counts toward the 25. The second is a difference in policy, and
the third is one list repeating another.

## Survived, with outside evidence

We read the abstract, entry or table linked in the last column. We did not check the
proofs themselves, and most of the papers are recent preprints.

| Problem | Says open | Says settled | What we checked |
|---|---|---|---|
| Balister–Győri–Schelp conjecture | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Arxiv/2607.08630/BalisterGyoriSchelp.lean) | [Left to Solve](https://lefttosolve.com/p/Arxiv.2607.08630.balister_gyori_schelp_conjecture) | [arXiv:2611.32557](https://arxiv.org/abs/2611.32557) proves it |
| Manickam–Miklós–Singhi conjecture | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Paper/ManickamMiklosSinghiConjecture.lean) | [Left to Solve](https://lefttosolve.com/p/ManickamMiklosSinghiConjecture.manickam_miklos_singhi_conjecture) | [arXiv:2611.41040](https://arxiv.org/abs/2611.41040) proves it |
| Beck–Fiala conjecture | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Wikipedia/BeckFialaConjecture.lean) | [Left to Solve](https://lefttosolve.com/p/BeckFiala.beck_fiala_conjecture) | [arXiv:2609.20979](https://arxiv.org/abs/2609.20979) proves the Komlós conjecture, which implies it |
| Smale's mean value conjecture, constant 1 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Wikipedia/MeanValueProblem.lean) | [Left to Solve](https://lefttosolve.com/p/MeanValueProblem.mean_value_problem) | [arXiv:2610.36158](https://arxiv.org/abs/2610.36158) explains a counterexample |
| TxGraffiti conjecture 3 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/Arxiv/2507.17780/3.lean) | [Left to Solve](https://lefttosolve.com/p/Arxiv.2507.17780.tx_graffiti_conjecture_3) | [arXiv:2609.10783](https://arxiv.org/abs/2609.10783) gives a 50-vertex counterexample to a weaker claim |
| Erdős 21, is it 3n + O(1)? | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/21.lean) | [Left to Solve](https://lefttosolve.com/p/Erdos21.erdos_21.variants.three_n) | [arXiv:2606.24878](https://arxiv.org/abs/2606.24878) proves a lower bound near 3.053n |
| Erdős 59, graphs with no 4-cycle | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/59.lean) | [Left to Solve](https://lefttosolve.com/p/Erdos59.erdos_59.variants.c4) | [arXiv:2610.39595](https://arxiv.org/abs/2610.39595) proves it |
| Erdős 338, order after finite removal | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/338.lean) | [Left to Solve](https://lefttosolve.com/p/Erdos338.erdos_338.variants.same_order_after_finite_removal) | [arXiv:2611.33191](https://arxiv.org/abs/2611.33191) proves a stronger claim |
| Erdős 768 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/768.lean), [Erdős database](https://teorth.github.io/erdosproblems/?page=768&pageSize=1) | [Left to Solve](https://lefttosolve.com/p/Erdos768.erdos_768) | [arXiv:2606.24872](https://arxiv.org/abs/2606.24872) resolves it |
| Erdős 996 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/996.lean), [Erdős database](https://teorth.github.io/erdosproblems/?page=996&pageSize=1) | [Left to Solve](https://lefttosolve.com/p/Erdos996.erdos_996) | [arXiv:2604.18535](https://arxiv.org/abs/2604.18535) gives counterexamples |
| Erdős 1075 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/1075.lean), [Erdős database](https://teorth.github.io/erdosproblems/?page=1075&pageSize=1) | [Left to Solve](https://lefttosolve.com/p/Erdos1075.erdos_1075) | [Zenodo 22667633](https://zenodo.org/records/22667633) is titled as a counterexample |
| Erdős 1199, Owings's question | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/1199.lean), [Erdős database](https://teorth.github.io/erdosproblems/?page=1199&pageSize=1) | [Left to Solve](https://lefttosolve.com/p/Erdos1199.erdos_1199) | [arXiv:2607.17333](https://arxiv.org/abs/2607.17333) answers yes |
| Erdős 1221, part i | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/1221.lean), [Erdős database](https://teorth.github.io/erdosproblems/?page=1221&pageSize=1) | [Left to Solve](https://lefttosolve.com/p/Erdos1221.erdos_1221.parts.i) | [arXiv:2609.07196](https://arxiv.org/abs/2609.07196) resolves it |
| Erdős 1221, part ii | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/1221.lean), [Erdős database](https://teorth.github.io/erdosproblems/?page=1221&pageSize=1) | [Left to Solve](https://lefttosolve.com/p/Erdos1221.erdos_1221.parts.ii) | [arXiv:2609.07196](https://arxiv.org/abs/2609.07196) resolves it |
| OEIS A117531 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/OEIS/117531.lean) | [Left to Solve](https://lefttosolve.com/p/OeisA117531.conjecture) | [The OEIS entry](https://oeis.org/A117531) says the conjecture is true |
| OEIS A261876, conjecture 3 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/OEIS/261876.lean) | [Left to Solve](https://lefttosolve.com/p/OeisA261876.conjecture_3) | [The OEIS entry](https://oeis.org/A261876) notes a disproof |
| OEIS A092243 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/OEIS/92243.lean) | [Left to Solve](https://lefttosolve.com/p/OeisA92243.conjecture1) | [The table in OEIS](https://oeis.org/A092243/a092243_1.txt) lists a positive value at 261150 |
| OEIS A157237 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/OEIS/157237.lean) | [Left to Solve](https://lefttosolve.com/p/OeisA157237.conjecture) | We recomputed the counterexample, n = 333811606269876, and it holds |

## Survived, between the two main lists

These two lists are kept by different people. The status words were read in both on
the day of the check.

| Problem | Says open | Says settled | What we checked |
|---|---|---|---|
| Erdős 81 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/81.lean) | [Erdős database](https://teorth.github.io/erdosproblems/?page=81&pageSize=1) | The database changed to proved on 2026-10-15 |
| Erdős 96 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/96.lean) | [Erdős database](https://teorth.github.io/erdosproblems/?page=96&pageSize=1) | The database changed to disproved on 2026-10-16 |
| Erdős 212 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/212.lean) | [Erdős database](https://teorth.github.io/erdosproblems/?page=212&pageSize=1) | The database changed to disproved on 2026-12-15 |
| Erdős 623 | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/623.lean) | [Erdős database](https://teorth.github.io/erdosproblems/?page=623&pageSize=1) | The database changed to independent on 2026-10-26 |
| Erdős 348 | [Erdős database](https://teorth.github.io/erdosproblems/?page=348&pageSize=1) | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/348.lean) | [arXiv:2609.25107](https://arxiv.org/abs/2609.25107) says it answers the problem |
| Erdős 906 | [Erdős database](https://teorth.github.io/erdosproblems/?page=906&pageSize=1) | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/906.lean) | [arXiv:2607.20816](https://arxiv.org/abs/2607.20816) says it answers the problem |
| Erdős 919 | [Erdős database](https://teorth.github.io/erdosproblems/?page=919&pageSize=1) | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/919.lean) | The file says the first question is independent of ZFC and gives references |
| Erdős 1207 | [Erdős database](https://teorth.github.io/erdosproblems/?page=1207&pageSize=1) | [Formal Conjectures](https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures/ErdosProblems/1207.lean) | The file cites [arXiv:2607.05374](https://arxiv.org/abs/2607.05374) for the yes-or-no part. The database entry also asks for a general estimate |

## Real, and resting on one machine-checked proof

Formal Conjectures says open for each of these. Left to Solve has a proof in Lean,
says its reviewers found the statement faithful, and found no earlier proof. We found
nothing else to compare with, so these are not in the count.

- [Erdős 74, square-root version](https://lefttosolve.com/p/Erdos74.erdos_74.variants.sqrt)
- [Erdős 344, square root of 2 version](https://lefttosolve.com/p/Erdos344.erdos_344.variants.sqrt_two)
- [Erdős 387, Schinzel's version](https://lefttosolve.com/p/Erdos387.erdos_387.variants.schinzel)
- [Erdős 889, finiteness version](https://lefttosolve.com/p/Erdos889.erdos_889.variants.v1_eq_1_finite)
- [OEIS A079727, conjecture 1](https://lefttosolve.com/p/OeisA79727.conjecture1)
- [OEIS A100800](https://lefttosolve.com/p/OeisA100800.conjecture)
- [OEIS A110566](https://lefttosolve.com/p/OeisA110566.conjecture)
- [Bound for convex sets](https://lefttosolve.com/p/VCDimConvex.hasAddVCNDimAtMost_n_two_of_convex_rn_add_one)

For A110566 we computed the first 4,000 terms. The value 81 does not occur, which
fits the claimed counterexample and does not prove it.

## Did not survive

We read Left to Solve's review notes for about 95 of the disagreements. In about 13 of
them, or one in seven, the formal statement is true for a reason that does not answer the
question people care about. Examples:

- Erdős 36, upper and lower: the statement asks to beat an old record that had
  already been beaten.
- Erdős 357, the O and o versions: any small enough function will do.
- Erdős 332: it asks for some sufficient condition, and one was known.
- Erdős 1045: the formal statement is a bound from 1961, and the real question is open.
- Green 22: the proof improves the bound, and the question of good bounds stays open.
- Erdős 117 and 321, between the two main lists: "estimate as well as possible"
  has no clear point at which it is solved.

These pages are still correct about what each list says. They need the exact statement
in view, which the statement page already shows. A label for them is left for later.

## What this means for the site

- The premise holds, and the disagreements are about named conjectures as well as
  small variants.
- Most of those we read have one cause: Formal Conjectures has not caught up with a result from
  the last six months. The site should present that as a list that is behind, and not as
  mathematicians in dispute. A few pairs say proved in one list and disproved in the
  other. The ones we read came from questions put the other way round or from different
  parts. Erdős 1022 may be a true contradiction and is not settled here.
- The number will go down when the lists catch up and up when new results appear. It
  needs the scheduled runs to stay true.
