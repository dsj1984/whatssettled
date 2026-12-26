/**
 * Classes of mathematics that also hold the problems of other classes whose title names them.
 * Most open problems come with a subject area of arXiv, which has none for these: a question on
 * black holes stands under differential geometry there. The rules for all other subjects are
 * `ALSO_BY_TITLE` in core, which does not know the classes. Print what a rule adds before
 * keeping it: a Green's function of number theory is no potential theory.
 */
interface ClassRule {
  /** The class of the MSC that the problems join. */
  readonly code: string;
  readonly words: RegExp;
  /** Theorems that belong to the class too, and whose name does not say so. */
  readonly theorems?: readonly string[];
}

const RULES: readonly ClassRule[] = [
  {
    code: '06',
    words:
      /\b(?:(?<!\w-)(?:distributive|semimodular|complete|congruence|residuated) lattices?|lattice-ordered|posets?|partial(?:ly)? order(?:s|ed)?|linear orders?|antichains?|(?:Boolean|Heyting) algebras?|well-quasi-order\w*)\b/i,
  },
  {
    code: '08',
    words:
      /\b(?:universal algebras?|free algebras?|Mal['’]?cev algebras?|varieties of (?:algebras|groupoids|lattices|semigroups)|linear quasigroups?|magmas?|analogous semigroups|(?:finite|commutative|zero-divisor graphs of|most|class of) semigroups?|equational theor(?:y|ies)|word problem)\b/i,
  },
  {
    code: '19',
    words:
      /(?:\bK-theor\w+|\bK-groups?\b|\bWitt vectors?\b|\bBrauer groups?\b|\bprojective modules?\b|\bBott periodicity\b|\bBaum[–-]Connes\b|\bWhitehead torsion\b|\bcyclic homology\b|\bS[–-]cobordism)/i,
    theorems: ["Swan's theorem", 'Atiyah–Singer index theorem', 'Adams conjecture'],
  },
  {
    code: '31',
    words:
      /\b(?:(?<!mock |half-)harmonic (?:functions?|measures?)|functions harmonic on|subharmonic|superharmonic|(?:logarithmic|condenser|Newtonian|analytic|electrostatic) capacity|Green['’]s function (?:for|in)|Dirichlet problem|Riesz (?:energy|potentials?)|potential theory|equilibrium measures?|Poisson integral)\b/i,
    theorems: ["Harnack's theorem", 'Poisson–Jensen formula', "Bôcher's theorem"],
  },
  {
    code: '32',
    words:
      /\b(?:several complex variables|pseudo-?convex\w*|plurisubharmonic|holomorphic (?:mappings?|extension|discs?|disks?)|holomorphic functions on complex manifolds|Stein manifolds?|CR (?:manifolds?|structures?|maps?)|Bergman (?:kernels?|metrics?|spaces?)|(?<!quasi-)K[aä]hler (?:manifolds?|metrics?|surfaces?)|complex (?:manifolds?|analytic spaces?|tori)|domains? of holomorphy)\b/i,
    theorems: [
      'Newlander–Niremberg theorem',
      'Edge-of-the-wedge theorem',
      "Bochner's tube theorem",
      "Hartogs's theorem",
      'Remmert–Stein theorem',
      "Siu's semicontinuity theorem",
    ],
  },
  {
    code: '33',
    words:
      /\b(?:special functions?(?! of)|hypergeometric|(?:Bessel|(?<!-)Gamma|theta|Airy|Legendre) functions?|polylogarithms?|orthogonal polynomials?|Painlev[eé] (?:equations?|transcendents?)|(?:Hermite|Laguerre|Jacobi|Legendre|Chebyshev) polynomials?)\b/i,
  },
  {
    code: '34',
    words:
      /\b(?:(?<!partial |stochastic |fractional )(?:ordinary differential equations?|ODEs?|delay differential equations?)|limit cycles?|Sturm[–-]Liouville|Riccati equations?|Hopf bifurcations?|integral curves)\b/i,
    theorems: [
      "Liénard's theorem",
      'Poincaré–Bendixson theorem',
      'Bendixson–Dulac theorem',
      'Lyapunov–Malkin theorem',
      'Markus−Yamabe theorem',
      'Hartman–Grobman theorem',
    ],
  },
  {
    code: '39',
    words:
      /\b(?:functional equation (?:and|of)|difference equations?|recurrence (?:relations?|sequences?|with|involving|a\(n)|(?:linear|nested|nonlinear|prime-generating|coupled nonlinear|four-term) recurrences?|recurrences and|recurrence of nested|iterated maps|Somos sequences?)/i,
    theorems: [
      'Akra–Bazzi theorem',
      'Master theorem (analysis of algorithms)',
      'Bohr–Mollerup theorem',
    ],
  },
  {
    code: '41',
    words:
      /\b(?:uniform approximation|approximation theory|splines?|Lagrange interpolation|interpolation with|asymptotic expansion for|Pad[eé] approximants?|quadrature formulas?|Chebyshev polynomials over the reals|Bernstein (?:polynomials?|approximations?)|Weierstrass approximation)\b/i,
    theorems: [
      "Mergelyan's theorem",
      "Runge's theorem",
      'Müntz–Szász theorem',
      'Stone–Weierstrass theorem',
      'Universal approximation theorem',
    ],
  },
  {
    code: '43',
    words:
      /\b(?:Haar measures?|(?:weak |uniform )?amenability|amenable (?:groups?|normal)|Fourier algebras?|Kazhdan['’]s property|(?<!the )positive definite functions and|Pontryagin dual\w*|locally compact (?:abelian )?group|spectral sets?|Fuglede['’]s conjecture|Peter[–-]Weyl|Plancherel (?:theorem|formula)|spherical functions|F[oø]lner|Fourier (?:analysis|transform) on (?:the additive|\$?L))\b/i,
  },
  {
    code: '44',
    words:
      /\b(?:(?<!fast |quantum )(?:Laplace|Fourier|Radon|Hilbert|Mellin|Riesz) transforms?|wavelets?|Mellin inversion|Fourier inversion|Paley[–-]Wiener|Titchmarsh convolution|spherical means|convolution theorem)\b/i,
    theorems: ['Fourier theorem'],
  },
  {
    code: '49',
    words:
      /\b(?:calculus of variations|optimal control|optimal transport|minimal surfaces?|(?<!edge-)isoperimetric|geometric measure theory|free boundary|shape optimi[sz]ation|Hamilton[–-]Jacobi|Wasserstein (?:barycenters?|distances?|space|[–-]Ebin)|Willmore|(?<!q-)variational inequalities)\b/i,
    theorems: ["Noether's theorem", "Danskin's theorem", 'Hilbert projection theorem'],
  },
  {
    code: '58',
    words:
      /\b(?:Laplacian (?:eigenvalue|of a generic|on k-forms)|eigenvalue comparison|Atiyah[–-](?:Singer|Bott)|harmonic maps?|Dirac operators?|Yang[–-]Mills (?:existence|connections|theory)|Banach manifolds?|(?:invariant|diameter as a) Morse function|Morse index)\b/i,
    theorems: [
      "Sard's theorem",
      "Stokes's theorem",
      "De Rham's theorem",
      'Frobenius theorem (differential topology)',
      'Cartan–Kähler theorem',
      'Inverse function theorem',
      'Nash–Moser theorem',
      'Malgrange preparation theorem',
      'Mountain pass theorem',
      'Preimage theorem',
    ],
  },
  {
    code: '70',
    words:
      /\b(?:(?:three|four|n)-body problems?|celestial mechanics|central configurations?|rigid bod(?:y|ies)|(?<!port-)Hamiltonian systems?|Newtonian (?:gravity|gravitational)|classical mechanics|pendulum|Kolmogorov[–-]Arnold[–-]Moser)\b/i,
    theorems: [
      'Perpendicular axis theorem',
      'Parallel axis theorem',
      "König's theorem (kinetics)",
      'Shell theorem',
      "Noether's theorem",
      "Euler's rotation theorem",
      'Carathéodory–Jacobi–Lie theorem',
    ],
  },
  {
    code: '74',
    words:
      /\b(?:elasticity|elastic bod(?:y|ies)|crack propagation|buckling|rigid origami|Kirchhoff[–-]Love)\b/i,
    theorems: [
      'Theorem of three moments',
      "Castigliano's first and second theorems",
      "Betti's theorem",
      "Saint-Venant's theorem",
      "Clapeyron's theorem",
    ],
  },
  {
    code: '76',
    words:
      /\b(?:Navier[– -]Stokes|Euler (?:equations?|flows?)|incompressible (?:fluid|viscous|MHD)|compressible (?:fluids|MHD|Couette)|(?:perfect|viscous) fluids?|fluid (?:flow|equations)|fluids flow|vortex|vorticit(?:y|ies)|MHD|Boussinesq|Rayleigh[–-](?:B[eé]nard|Taylor)|Camassa[–-]Holm|Stokes equations|porous media)\b/i,
    theorems: [
      "Kelvin's circulation theorem",
      'Taylor–Proudman theorem',
      "Helmholtz's theorems",
      'Kutta–Joukowski theorem',
    ],
  },
  {
    code: '78',
    words:
      /\b(?:Maxwell['’]s equations|Maxwell eigenvalue|Vlasov[–-]Maxwell|electromagnetic|electrostatic|cloaking|wave scattering|magnetic (?:Dirichlet|Schr[oö]dinger))\b/i,
    theorems: ["Poynting's theorem", 'Optical theorem'],
  },
  {
    code: '80',
    words:
      /\b(?:heat (?:equations?|flow(?! of))(?<!harmonic map heat flow)|thermodynamic entropy|Stefan problems?|hot spots|premixed flames?)\b/i,
    theorems: [
      'Clausius theorem',
      'Fluctuation theorem',
      'Crooks fluctuation theorem',
      'Equipartition theorem',
    ],
  },
  {
    code: '83',
    words:
      /\b(?:general relativity|black holes?|Einstein[–-](?:Euler|Vlasov)|Einstein-de Sitter|Lorentz distances|Minkowski spacetime|spacetimes)\b/i,
    theorems: [
      'Penrose–Hawking singularity theorems',
      'Goldberg–Sachs theorem',
      'Peeling theorem',
      "Lovelock's theorem",
      'Positive energy theorem',
    ],
  },
  {
    code: '92',
    words:
      /\b(?:chemotaxis|predator|tumou?r|epidemic|population models|biological systems|chemical reaction networks|phylogen\w+|phosphorylation networks|protein structures)\b/i,
  },
];

/** The classes that a title adds. Those a problem has already are for the caller to leave out. */
export function classesByTitle(title: string): string[] {
  const name = title.toLowerCase();
  return RULES.filter(
    ({ words, theorems = [] }) =>
      words.test(title) || theorems.some((theorem) => theorem.toLowerCase() === name),
  ).map(({ code }) => code);
}
