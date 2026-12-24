/**
 * What each solved entry asks, in our own words, and its class in the MSC. Claude wrote
 * these on 2026-12-24. The lists are historical, so nobody has to add to this: an entry
 * that is missing here gets no page. Hilbert's fifth, seventh and seventeenth problems are
 * missing because Formal Conjectures lists them.
 */
export interface Entry {
  readonly title: string;
  readonly question: string;
  readonly msc: string;
  /** The page of `thousand-theorems` or `solved-conjectures` about the same result. */
  readonly page?: string;
}

export const ENTRIES: Readonly<Record<string, Entry>> = {
  'hilbert-3': {
    title: "Hilbert's third problem",
    question:
      'If two polyhedra have the same volume, can one always be cut into finitely many pieces that form the other?',
    msc: '52',
  },
  'hilbert-6a': {
    title: "Hilbert's sixth problem: axioms of probability",
    question: 'Can probability theory be built on a short list of axioms?',
    msc: '60',
  },
  'hilbert-10': {
    title: "Hilbert's tenth problem",
    question:
      'Is there one method that decides, for every polynomial equation with integer coefficients, whether it has a solution in integers?',
    msc: '11',
    page: 'theorem:Q16251580',
  },
  'hilbert-11': {
    title: "Hilbert's eleventh problem",
    question:
      'How can quadratic forms be classified when their coefficients lie in a number field?',
    msc: '11',
  },
  'hilbert-14': {
    title: "Hilbert's fourteenth problem",
    question:
      'When a field of fractions is cut down to its polynomials, can the result always be built from finitely many of them?',
    msc: '13',
  },
  'hilbert-15': {
    title: "Hilbert's fifteenth problem",
    question: "Can Schubert's method of counting geometric figures be put on a rigorous footing?",
    msc: '14',
  },
  'hilbert-18a': {
    title: "Hilbert's eighteenth problem: space groups",
    question:
      'Are there only finitely many essentially different ways to repeat a pattern in space, in every dimension?',
    msc: '20',
  },
  'hilbert-18b': {
    title: "Hilbert's eighteenth problem: anisohedral tiles",
    question:
      'Is there a solid that fills space with copies of itself, but only in patterns that treat some copies differently?',
    msc: '52',
  },
  'hilbert-18c': {
    title: "Hilbert's eighteenth problem: sphere packing",
    question: 'What is the densest way to pack equal balls in space?',
    msc: '52',
    page: 'conjecture:kepler-conjecture',
  },
  'hilbert-19': {
    title: "Hilbert's nineteenth problem",
    question:
      'Are the solutions of regular problems in the calculus of variations always analytic?',
    msc: '35',
  },
  'hilbert-21': {
    title: "Hilbert's twenty-first problem",
    question:
      'Is there always a linear differential equation with given singular points and a given monodromy group?',
    msc: '34',
  },
  'smale-11b': {
    title: "Smale's eleventh problem: real one-dimensional dynamics",
    question: 'Can every smooth map of an interval be approximated by hyperbolic ones?',
    msc: '37',
  },
  'smale-14': {
    title: "Smale's fourteenth problem: the Lorenz attractor",
    question: "Do Lorenz's equations for weather really have a strange attractor?",
    msc: '37',
  },
  'smale-17': {
    title: "Smale's seventeenth problem",
    question:
      'Can one solution of a system of polynomial equations be found in polynomial time, on average?',
    msc: '65',
  },
  'thurston-1': {
    title: "Thurston's first question: geometrization",
    question:
      'Can every closed 3-manifold be cut into pieces that each have one of eight geometries?',
    msc: '57',
    page: 'conjecture:geometrization-conjecture',
  },
  'thurston-2': {
    title: "Thurston's second question: finite group actions",
    question:
      'Does every finite group action on a geometric 3-manifold preserve some geometry of it?',
    msc: '57',
  },
  'thurston-3': {
    title: "Thurston's third question: geometrization of orbifolds",
    question: 'Can 3-dimensional orbifolds be cut into geometric pieces, as 3-manifolds can?',
    msc: '57',
  },
  'thurston-4': {
    title: "Thurston's fourth question: hyperbolic Dehn surgery",
    question:
      'How many ways of filling a hole in a hyperbolic 3-manifold give a result that is not hyperbolic?',
    msc: '57',
  },
  'thurston-5': {
    title: "Thurston's fifth question: geometric tameness",
    question: 'Are all Kleinian groups geometrically tame?',
    msc: '30',
  },
  'thurston-6': {
    title: "Thurston's sixth question: limits of Kleinian groups",
    question: 'Is every Kleinian group a limit of geometrically finite ones?',
    msc: '30',
  },
  'thurston-7': {
    title: "Thurston's seventh question: Schottky groups",
    question:
      'Is there a theory of Schottky groups and their limits like the one for quasi-Fuchsian groups?',
    msc: '30',
  },
  'thurston-8': {
    title: "Thurston's eighth question: limits of quasi-Fuchsian groups",
    question: 'What do limits of quasi-Fuchsian groups with accidental parabolics look like?',
    msc: '30',
  },
  'thurston-9': {
    title: "Thurston's ninth question: topological tameness",
    question: 'Are all Kleinian groups topologically tame?',
    msc: '57',
    page: 'theorem:Q3893473',
  },
  'thurston-10': {
    title: 'Ahlfors measure zero problem',
    question: 'Does the limit set of a Kleinian group fill the whole sphere or have area zero?',
    msc: '30',
  },
  'thurston-11': {
    title: 'Ending lamination conjecture',
    question:
      'Is a hyperbolic 3-manifold determined by its topology and by what happens at its ends?',
    msc: '57',
  },
  'thurston-12': {
    title: "Thurston's twelfth question: quasi-isometry of Kleinian groups",
    question: 'Which Kleinian groups look alike from far away?',
    msc: '30',
  },
  'thurston-13': {
    title: "Thurston's thirteenth question: dimension of limit sets",
    question:
      'Is a Kleinian group geometrically finite whenever its limit set has a dimension below 2?',
    msc: '30',
  },
  'thurston-14': {
    title: "Thurston's fourteenth question: Cannon–Thurston maps",
    question:
      'Do Cannon–Thurston maps, which carry the boundary of a surface group onto its limit set, always exist?',
    msc: '57',
  },
  'thurston-15': {
    title: "Thurston's fifteenth question: separable subgroups",
    question:
      'Can the finitely generated subgroups of a Kleinian group be told apart by finite quotients?',
    msc: '57',
  },
  'thurston-16': {
    title: 'Virtually Haken conjecture',
    question:
      'Does every aspherical closed 3-manifold have a finite cover that contains an essential surface?',
    msc: '57',
  },
  'thurston-17': {
    title: 'Virtually positive Betti number conjecture',
    question: 'Does every aspherical closed 3-manifold have a finite cover with infinite homology?',
    msc: '57',
  },
  'thurston-18': {
    title: 'Virtually fibered conjecture',
    question:
      'Does every hyperbolic 3-manifold have a finite cover that is a bundle of surfaces over a circle?',
    msc: '57',
  },
  'thurston-24': {
    title: "Thurston's last question: hyperbolic structures and Heegaard genus",
    question: 'Are most 3-manifolds of a given Heegaard genus hyperbolic?',
    msc: '57',
  },
  'simon-1984-1b': {
    title: 'Painlevé conjecture',
    question:
      'Can bodies that move under gravity alone fly apart to infinity in finite time, without a collision?',
    msc: '70',
  },
  'simon-1984-9a': {
    title: 'Asymptotic completeness for short-range forces',
    question:
      'Does a quantum system with short-range forces always end up as separate, freely moving clusters?',
    msc: '81',
  },
  'simon-1984-10b': {
    title: 'Scott correction',
    question: 'Is the predicted next term in the ground state energy of heavy atoms right?',
    msc: '81',
  },
  'simon-1984-10d': {
    title: 'Asymptotic neutrality of large atoms',
    question:
      'As the nuclear charge grows, does the number of electrons that an atom can bind stay close to it, in proportion?',
    msc: '81',
  },
  'simon-2000-4': {
    title: 'Ten Martini problem',
    question:
      'Is the spectrum of the almost Mathieu operator a Cantor set for every irrational frequency?',
    msc: '81',
  },
  'simon-2000-5': {
    title: "Simon's fifth problem: critical almost Mathieu operator",
    question:
      'Does the spectrum of the almost Mathieu operator have length zero at the critical coupling, for every irrational frequency?',
    msc: '81',
  },
  'simon-2000-6': {
    title: "Simon's sixth problem: almost Mathieu operator below critical coupling",
    question:
      'Is the spectrum of the almost Mathieu operator absolutely continuous below the critical coupling, for every irrational frequency?',
    msc: '81',
  },
  'simon-2000-7': {
    title: "Simon's seventh problem: slowly decaying potentials",
    question:
      'Can a potential that fades only a little faster than the square root of the distance still give singular continuous spectrum?',
    msc: '81',
  },
};
