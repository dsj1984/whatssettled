/**
 * The entries we read, by the page of Wikipedia that lists them. Its license does not fit
 * ours, so titles and questions are in our own words, and `find` is only the few words that
 * show the entry is still there. An entry that leaves the page loses its position. A new one
 * gets no page until it is added here, and nobody has to keep up.
 *
 * Left out: questions that another source already has a page for, such as P versus NP, the
 * factoring of integers, graph isomorphism, the log-rank conjecture, the Černý conjecture and
 * X + Y sorting, entries that are several questions at once, and a puzzle about digits that has
 * no article and no reference.
 */
export interface Entry {
  readonly find: string;
  readonly title: string;
  readonly question: string;
}

type Row = readonly [id: string, find: string, title: string, question: string];

const list = (rows: readonly Row[]): Readonly<Record<string, Entry>> =>
  Object.fromEntries(rows.map(([id, find, title, question]) => [id, { find, title, question }]));

export const LIST = 'List_of_unsolved_problems_in_computer_science';
export const CATEGORY = 'Category:Unsolved_problems_in_computer_science';

export const ENTRIES: Readonly<Record<string, Readonly<Record<string, Entry>>>> = {
  [LIST]: list([
    [
      'nc-versus-p',
      'NC = P',
      'NC versus P',
      'Can every problem that one computer solves quickly be solved far faster still by many computers working side by side?',
    ],
    [
      'p-versus-pspace',
      'P = PSPACE',
      'P versus PSPACE',
      'Can every problem that needs only a modest amount of memory also be solved in a modest amount of time?',
    ],
    [
      'l-versus-nl',
      'L = NL',
      'L versus NL',
      'When memory is very scarce, do lucky guesses let a computer solve problems that it could not solve without them?',
    ],
    [
      'ph-versus-pspace',
      'PH = PSPACE',
      'PH versus PSPACE',
      'Is every problem that needs only a modest amount of memory already in the polynomial hierarchy, the ladder of classes built on top of NP?',
    ],
    [
      'l-versus-p',
      'L = P',
      'L versus P',
      'Can every problem that is solved in a modest amount of time also be solved with very little memory?',
    ],
    [
      'l-versus-rl',
      'L = RL',
      'L versus RL',
      'When memory is very scarce, do random choices let a computer solve problems that it could not solve without them?',
    ],
    [
      'unique-games-conjecture',
      'Unique games conjecture',
      'Unique games conjecture',
      'Is it hard even to tell whether a certain kind of simple puzzle can be almost fully solved or hardly at all?',
    ],
    [
      'one-way-functions',
      'Do one-way functions exist',
      'Existence of one-way functions',
      'Is there a calculation that is easy to do and that no computer can undo in a reasonable time?',
    ],
    [
      'hartmanis-stearns-conjecture',
      'Hartmanis',
      'Hartmanis–Stearns conjecture',
      'If a machine can print the digits of a number at a steady pace, is that number either a fraction or transcendental, and never one such as the square root of 2?',
    ],
    [
      'graph-canonization',
      'Is graph canonization',
      'Graph canonization versus graph isomorphism',
      'Is giving every network a standard form just as hard as telling whether two networks are the same?',
    ],
    [
      'recognizing-leaf-powers',
      'Can leaf powers',
      'Recognizing leaf powers',
      'Can a computer quickly tell whether a network records which leaves of some tree are close together?',
    ],
    [
      'parity-games',
      'Can parity games',
      'Solving parity games in polynomial time',
      'Can a computer quickly tell who wins a parity game, an endless game of moving a token along the arrows of a network?',
    ],
    [
      'bounded-clique-width',
      'Can graphs of bounded clique-width',
      'Recognizing graphs of bounded clique-width',
      'Can a computer quickly tell whether a network can be put together with only a few labels?',
    ],
    [
      'simple-closed-quasigeodesic',
      'Can one find a simple closed quasigeodesic',
      'Finding a simple closed quasigeodesic on a convex polyhedron',
      'Can a computer quickly find a loop on a solid with flat faces that never crosses itself and is as straight as it can be?',
    ],
    [
      'simultaneous-embedding',
      'Can a simultaneous embedding with fixed edges',
      'Simultaneous embedding of two graphs with fixed edges',
      'Can a computer quickly tell whether two networks that share points can each be drawn without crossings, with the shared lines in the same place?',
    ],
    [
      'skolem-problem',
      'Skolem problem',
      'Skolem problem',
      'Can a computer always tell whether a sequence in which each number is a fixed sum of multiples of the ones before it ever reaches zero?',
    ],
    [
      'hilberts-tenth-over-rationals',
      "Hilbert's tenth problem over",
      'Hilbert’s tenth problem over the rational numbers',
      'Can a computer always tell whether an equation between polynomials has a solution in fractions?',
    ],
    [
      'dynamic-optimality-conjecture',
      'The dynamic optimality conjecture',
      'Dynamic optimality conjecture',
      'Are splay trees, which move each item they look up to the top, always nearly as fast as the best possible search tree?',
    ],
    [
      'depth-first-search-in-nc',
      'Can a depth-first search tree',
      'Depth-first search in parallel',
      'Can many computers working side by side explore a network depth first much faster than one computer can?',
    ],
    [
      'faster-fourier-transform',
      'Can the fast Fourier transform',
      'Beating the fast Fourier transform',
      'Is there a way to split a signal into its frequencies that takes fewer steps than the fast Fourier transform?',
    ],
    [
      'fastest-integer-multiplication',
      'What is the fastest algorithm for multiplication of two',
      'Fastest way to multiply two whole numbers',
      'How few steps are enough to multiply two very long numbers?',
    ],
    [
      'shellsort-average-case',
      'What is the lowest possible average-case time complexity of Shellsort',
      'Average speed of Shellsort',
      'How fast can Shellsort, a simple way to put a list in order, be on average with the best choice of steps?',
    ],
    [
      'edit-distance',
      'Can the edit distance',
      'Edit distance in strongly subquadratic time',
      'Can a computer count the changes that turn one text into another much faster than by comparing every letter with every letter?',
    ],
    [
      'matrix-multiplication',
      'What is the fastest algorithm for matrix multiplication',
      'Fastest way to multiply matrices',
      'How few steps are enough to multiply two large tables of numbers?',
    ],
    [
      'all-pairs-shortest-paths',
      'Can all-pairs shortest paths',
      'All-pairs shortest paths in strongly subcubic time',
      'Can a computer find the shortest routes between all pairs of places much faster than by trying every place as a stop on every route?',
    ],
    [
      'polynomial-identity-testing',
      'lemma for polynomial identity testing',
      'Polynomial identity testing without random numbers',
      'Can a computer quickly tell, without random choices, whether two formulas always give the same result?',
    ],
    [
      'envy-free-cake-cutting',
      'How many queries are required for envy-free',
      'Number of questions needed for envy-free cake-cutting',
      'How many questions must be asked to divide a cake so that nobody prefers the share of somebody else?',
    ],
    [
      'minimum-spanning-tree',
      'What is the algorithmic complexity of the minimum spanning tree',
      'Complexity of the minimum spanning tree problem',
      'How few steps are enough to find the cheapest way to connect all the points of a network?',
    ],
    [
      'gilbert-pollak-conjecture',
      'Gilbert',
      'Gilbert–Pollak conjecture',
      'How much shorter can a network of roads between towns get when it may have junctions outside the towns, and is it never more than about 13 percent?',
    ],
    [
      'barendregt-geuvers-klop-conjecture',
      'Barendregt',
      'Barendregt–Geuvers–Klop conjecture',
      'In the systems of rules behind many programming languages and proof checkers, if every program can be made to finish, does every way of running it finish?',
    ],
    [
      'exponential-linear-logic',
      'Is multiplicative-exponential linear logic',
      'Decidability of multiplicative-exponential linear logic',
      'Can a computer always tell whether a statement can be proved in this logic, which keeps count of how often each assumption is used?',
    ],
    [
      'aanderaa-karp-rosenberg-conjecture',
      'Is the Aanderaa',
      'Aanderaa–Karp–Rosenberg conjecture',
      'To check a property of a network that adding connections cannot spoil, must every possible connection be looked at in the worst case?',
    ],
    [
      'generalized-star-height',
      'Generalized star-height problem',
      'Generalized star-height problem',
      'Can every pattern that a simple machine recognizes be written with only a limited depth of repeats inside repeats?',
    ],
    [
      'separating-words',
      'Separating words problem',
      'Separating words problem',
      'How large must a simple machine be to tell two given words of the same length apart?',
    ],
    [
      'minimal-uncompletable-word',
      'Determine whether the length of the minimal uncompletable word',
      'Length of the shortest uncompletable word',
      'When some text cannot be part of any message built from a given set of words, is there always a fairly short text like that?',
    ],
  ]),
  [CATEGORY]: list([
    [
      '3sum',
      '3SUM',
      '3SUM in strongly subquadratic time',
      'Can a computer find three numbers of a list that add up to zero much faster than by trying every pair?',
    ],
    [
      'berman-hartmanis-conjecture',
      'Berman',
      'Berman–Hartmanis conjecture',
      'Are all of the hardest problems in NP the same problem in disguise?',
    ],
    [
      'k-server-problem',
      'K-server problem',
      'k-server conjecture',
      'When requests come in one at a time, can a few servers always answer them with little more travel than if all requests had been known in advance?',
    ],
    [
      'online-matrix-vector-multiplication',
      'Online matrix-vector multiplication problem',
      'Online matrix-vector multiplication conjecture',
      'When the columns to multiply a table of numbers by come one at a time, is there no way that is much faster than doing each from scratch?',
    ],
  ]),
};
