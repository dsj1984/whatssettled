/**
 * The entries we read, by the article that lists them. The articles have a license that
 * ours does not fit, so the titles and questions are in our own words, and `find` is only
 * the few words that show the entry is still there. An entry that leaves its article loses
 * its page. A new one gets none until it is added here, and nobody has to keep up.
 *
 * Left out: questions that mathematics or other sources already have a page for, wishes for
 * a better product, entries that are several questions at once, and riddles that have been
 * solved since, such as the signal BLC1.
 */
export interface Entry {
  readonly find: string;
  readonly title: string;
  /** Null under the rules for medicine, where we word nothing, and where the title is the question. */
  readonly question: string | null;
  /** A number of OpenAlex, `own:` and one of our IDs, or `msc:` and a class of mathematics. */
  readonly subfield: string;
  /** Other names that readers may search for. */
  readonly names?: readonly string[];
}

type Row = readonly [id: string, find: string, title: string, question: string | null];

function list(subfield: string, rows: readonly Row[]): [string, Entry][] {
  return rows.map(([id, find, title, question]) => [id, { find, title, question, subfield }]);
}

export const ENTRIES: Readonly<Record<string, Readonly<Record<string, Entry>>>> = {
  List_of_unsolved_problems_in_physics: Object.fromEntries([
    ...list('own:general-physics', [
      [
        'theory-of-everything',
        'Theory of everything',
        'Theory of everything',
        'Can one set of laws explain every force and particle in nature?',
      ],
      [
        'fine-tuned-constants',
        'Dimensionless physical constants',
        'Values of the constants of nature',
        'Why do the basic constants of physics have the values they have, and could they have been different?',
      ],
      [
        'measurement-problem',
        'Interpretation of quantum mechanics',
        'Interpretation of quantum mechanics',
        'What does quantum theory say about reality, and what happens when something is measured?',
      ],
      [
        'arrow-of-time',
        'Arrow of time',
        'Arrow of time',
        'Why does time run only one way, when most laws of physics work in both directions?',
      ],
      [
        'problem-of-time',
        'Problem of time',
        'Problem of time',
        'How can the time of quantum theory and the time of general relativity be the same thing?',
      ],
      [
        'ball-lightning',
        'Ball lightning',
        'Ball lightning',
        'What are the glowing balls that people report during thunderstorms?',
      ],
    ]),
    ...list('3106', [
      [
        'quantum-gravity',
        'Quantum gravity',
        'Quantum gravity',
        'How does gravity work at the smallest scales, where quantum theory rules?',
      ],
      [
        'cosmic-censorship',
        'cosmic censorship hypothesis',
        'Cosmic censorship',
        'Is every singularity hidden inside a black hole, or can one be seen from outside?',
      ],
      [
        'holographic-principle',
        'Holographic principle',
        'Holographic principle',
        'Can everything inside a region of space be described by what is on its boundary?',
      ],
      [
        'emergent-spacetime',
        'Quantum spacetime',
        'Nature of space and time at the smallest scale',
        'Are space and time basic, or do they arise from something else?',
      ],
      [
        'cosmological-constant-problem',
        'Cosmological constant problem',
        'Cosmological constant problem',
        'Why is the energy of empty space so much smaller than quantum theory suggests?',
      ],
      [
        'hierarchy-problem',
        'Hierarchy problem',
        'Hierarchy problem',
        'Why is gravity so much weaker than the other forces?',
      ],
      [
        'magnetic-monopoles',
        'Magnetic monopoles',
        'Magnetic monopoles',
        'Is there a particle that is only a north pole or only a south pole?',
      ],
      [
        'neutron-lifetime-puzzle',
        'Neutron lifetime puzzle',
        'Neutron lifetime puzzle',
        'Why do two ways of measuring how long a free neutron lives give different answers?',
      ],
      [
        'proton-decay',
        'Proton decay',
        'Proton decay',
        'Does a proton last forever, or does it fall apart in the end?',
      ],
      [
        'grand-unification',
        'Grand Unification',
        'Grand unification',
        'Were the electromagnetic, weak and strong forces once a single force?',
      ],
      [
        'supersymmetry',
        'Supersymmetry',
        'Supersymmetry',
        'Does every known particle have a heavier partner that nobody has seen yet?',
      ],
      [
        'color-confinement',
        'Color confinement',
        'Color confinement',
        'Why is a quark never found on its own?',
      ],
      [
        'generations-of-matter',
        'Generations of matter',
        'Three generations of matter',
        'Why do quarks and leptons come in three families, and why with these masses?',
      ],
      [
        'neutrino-mass',
        'Neutrino mass',
        'Neutrino mass',
        'How heavy are neutrinos, and is a neutrino its own antiparticle?',
      ],
      [
        'strong-cp-problem',
        'Strong CP problem',
        'Strong CP problem',
        'Why does the strong force treat matter and antimatter alike, when theory allows a difference?',
      ],
      [
        'muon-magnetic-moment',
        'Anomalous magnetic dipole moment',
        'Magnetism of the muon',
        'Does the magnetism of the muon differ from what theory predicts, and why?',
      ],
      [
        'koide-formula',
        'Koide formula',
        'Koide formula',
        'Is the simple relation between the masses of the electron, muon and tau a coincidence?',
      ],
      [
        'strange-matter',
        'Strange matter',
        'Strange matter',
        'Does matter made of strange quarks exist, and is it stable?',
      ],
      [
        'glueballs',
        'Glueballs',
        'Glueballs',
        'Are there particles made only of gluons, the carriers of the strong force?',
      ],
      [
        'gallium-anomaly',
        'Gallium anomaly',
        'Gallium anomaly',
        'Why do experiments with gallium catch fewer neutrinos than expected?',
      ],
      [
        'reactor-antineutrino-anomaly',
        'Reactor antineutrino anomaly',
        'Reactor antineutrino anomaly',
        'Why did detectors near nuclear reactors count fewer antineutrinos than calculations predict?',
      ],
      [
        'mu-problem',
        'Mu problem',
        'Mu problem',
        'In theories with supersymmetry, why would one mass term be as small as it needs to be?',
      ],
      [
        'phases-of-quark-matter',
        'Quantum chromodynamics: What are the phases',
        'Phases of quark matter',
        'What forms does matter take when quarks and gluons are squeezed or heated to extremes?',
      ],
      [
        'nuclear-force',
        'Nuclei and nuclear astrophysics',
        'Nature of the nuclear force',
        'What exactly binds protons and neutrons into nuclei, and which nuclei can exist?',
      ],
    ]),
    ...list('own:cosmology', [
      [
        'dark-matter',
        'Dark matter: What is',
        'Dark matter',
        'What is the unseen matter that seems to hold galaxies together, if it is matter at all?',
      ],
      [
        'dark-energy',
        'Dark energy: What is',
        'Dark energy',
        'What makes the universe expand faster and faster?',
      ],
      [
        'cosmic-inflation',
        'Cosmic inflation',
        'Cosmic inflation',
        'Did the universe swell enormously in its first instant, and what made it do so?',
      ],
      [
        'cosmic-coincidence',
        'Cosmic coincidence problem',
        'Cosmic coincidence problem',
        'Why are the amounts of dark energy and dark matter so close to each other just now?',
      ],
      [
        'matter-antimatter-asymmetry',
        'Matter–antimatter asymmetry',
        'More matter than antimatter',
        'Why is there so much more matter than antimatter in the universe?',
      ],
      [
        'shape-of-the-universe',
        'Shape of the universe',
        'Shape of the universe',
        'Is space as a whole flat, curved, or closed in on itself?',
      ],
      [
        'size-of-the-universe',
        'Size of universe',
        'Size of the universe',
        'How big is the whole universe beyond the part we can see, and is it finite?',
      ],
      [
        'extra-dimensions',
        'Extra dimensions',
        'Extra dimensions',
        'Does space have more dimensions than the three we see?',
      ],
      [
        'hubble-tension',
        'Hubble tension',
        'Hubble tension',
        'Why do two ways of measuring how fast the universe expands give different answers?',
      ],
      [
        'cosmic-magnetic-fields',
        'Origin of cosmic magnetic fields',
        'Origin of cosmic magnetic fields',
        'Where did the magnetic fields in and between galaxies come from?',
      ],
      [
        'lithium-problem',
        'The lithium problem',
        'Cosmological lithium problem',
        'Why do old stars hold less lithium than the Big Bang should have made?',
      ],
    ]),
    ...list('own:galaxies', [
      [
        'astrophysical-jets',
        'Astrophysical jet',
        'Astrophysical jets',
        'How do some black holes and young stars shoot out narrow, very fast jets?',
      ],
      [
        'diffuse-interstellar-bands',
        'Diffuse interstellar bands',
        'Diffuse interstellar bands',
        'Which molecules between the stars leave hundreds of unexplained marks in starlight?',
      ],
    ]),
    ...list('own:solar-system', [
      [
        'kuiper-cliff',
        'Kuiper cliff',
        'Kuiper cliff',
        'Why does the belt of icy bodies beyond Neptune end so suddenly?',
      ],
      [
        'flyby-anomaly',
        'Flyby anomaly',
        'Flyby anomaly',
        'Why did some spacecraft gain slightly more speed than expected when they flew past Earth?',
      ],
    ]),
    ...list('own:stars', [
      [
        'magnetar-field',
        'Origin of magnetar magnetic field',
        'Magnetic fields of magnetars',
        'How do some dead stars get the strongest magnetic fields known?',
      ],
    ]),
    ...list('3102', [
      [
        'sonoluminescence',
        'Sonoluminescence',
        'Sonoluminescence',
        'Why does a bubble in a liquid flash with light when sound makes it collapse?',
      ],
    ]),
    ...list('own:fluids', [
      [
        'turbulence',
        'Turbulent flow',
        'Turbulence',
        'Is there a theory that predicts how a turbulent liquid or gas behaves?',
      ],
    ]),
    ...list('own:soft-matter', [
      [
        'glass-transition',
        'Amorphous solids',
        'Glass transition',
        'What happens when a liquid turns into glass, and is glass a true state of matter?',
      ],
      [
        'granular-convection',
        'Granular convection',
        'Brazil nut effect',
        'Why do the largest pieces rise to the top when a mix of grains is shaken?',
      ],
    ]),
    ...list('3104', [
      [
        'high-temperature-superconductivity',
        'High-temperature superconductivity',
        'High-temperature superconductivity',
        'Why do some materials carry electricity without loss at temperatures far above what the older theory allows?',
      ],
      [
        'cryogenic-electron-emission',
        'Cryogenic electron emission',
        'Cryogenic electron emission',
        'Why do some detectors give off more electrons in the dark as they get colder?',
      ],
      [
        'gauge-block-wringing',
        'Gauge block wringing',
        'Wringing of gauge blocks',
        'What makes very smooth metal blocks cling together when they are slid over each other?',
      ],
      [
        'five-halves-state',
        'Fractional Hall effect',
        'The 5/2 state of the quantum Hall effect',
        'What kind of order do electrons form in this state, and could it be used for computing?',
      ],
      [
        'metal-whiskers',
        'Metal whiskering',
        'Metal whiskers',
        'Why do hair-thin needles of metal grow out of some metal surfaces?',
      ],
      [
        'superfluid-helium-exponent',
        'Superfluid transition in helium-4',
        'Superfluid transition of helium',
        'Why do theory and an experiment in orbit give different numbers for how helium turns superfluid?',
      ],
    ]),
    ...list('3109', [
      [
        'injection-problem',
        'The injection problem',
        'Injection problem',
        'How do particles in space first get fast enough for shock waves to speed them up further?',
      ],
    ]),
    ...list('3107', [
      [
        'scharnhorst-effect',
        'Scharnhorst effect',
        'Scharnhorst effect',
        'Can light travel very slightly faster than usual between two metal plates that almost touch?',
      ],
      [
        'fault-tolerant-quantum-computers',
        'Threshold problem',
        'Large quantum computers',
        'Can quantum computers be made large and reliable enough to outrun their own errors?',
      ],
      [
        'topological-qubits',
        'Topological qubits',
        'Topological qubits',
        'Can a quantum computer be built from states that protect themselves from errors?',
      ],
    ]),
    ...list('own:plasma', [
      [
        'langmuirs-paradox',
        'paradox: In low-pressure plasmas',
        'Langmuir’s paradox',
        'Why do electrons in a thin plasma settle into an even spread of speeds so quickly?',
      ],
      [
        'fusion-power',
        'Plasma physics and fusion power',
        'Fusion power',
        'Can a hot plasma be held steady for long enough to run a power plant?',
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_astronomy: Object.fromEntries([
    ...list('own:cosmology', [
      [
        'cosmological-principle',
        'Is the universe homogeneous and isotropic at sufficiently',
        'Cosmological principle',
        'Does the universe look the same everywhere and in every direction at the largest scales?',
      ],
      [
        'horizon-problem',
        'Why is the distant universe so homogeneous',
        'Horizon problem',
        'Why do opposite ends of the sky look so alike, when light has had no time to pass between them?',
      ],
      [
        'axis-of-evil',
        'Axis of evil',
        'Axis of evil in the cosmic microwave background',
        'Why do large patterns in the oldest light seem to line up with the Solar System?',
      ],
      ['fate-of-the-universe', 'Big Freeze', 'Fate of the universe', 'How will the universe end?'],
      [
        'multiverse',
        'Is there a multiverse',
        'Multiverse',
        'Are there other universes, and could we ever tell?',
      ],
      [
        'cosmic-microwave-dipole',
        'Is the CMB dipole purely kinematic',
        'Warm side of the microwave background',
        'Is the oldest light warmer on one side of the sky only because we move, or is the universe itself lopsided?',
      ],
      [
        'constancy-of-dark-energy',
        'Is dark energy a pure cosmological constant',
        'Whether dark energy changes',
        'Has dark energy always been equally strong, or does it change over time?',
      ],
      [
        'cosmic-dawn',
        'evolve from cosmic dawn',
        'Cosmic dawn',
        'How did the first stars and galaxies change the gas that filled the early universe?',
      ],
      [
        'cause-of-the-big-bang',
        'What set the hot Big Bang in motion',
        'Cause of the Big Bang',
        'What set the Big Bang in motion?',
      ],
    ]),
    ...list('own:galaxies', [
      [
        'galaxy-rotation',
        'Galaxy rotation problem',
        'Rotation of galaxies',
        'Is dark matter the only reason why the outer parts of galaxies turn so fast?',
      ],
      [
        'age-metallicity-relation',
        'Age–metallicity relation',
        'Age and metals of stars in the Milky Way',
        'Do older stars in the disk of our galaxy always hold fewer heavy elements?',
      ],
      [
        'little-red-dots',
        'Little Red Dots',
        'Little red dots',
        'What are the small, red, very distant objects that the Webb telescope keeps finding?',
      ],
      [
        'black-hole-singularities',
        'Gravitational singularities',
        'What is inside a black hole',
        'Does general relativity break down at the center of a black hole, and what is there instead?',
      ],
      [
        'm-sigma-relation',
        'M–sigma relation',
        'Black holes and their galaxies',
        'Why does the mass of a giant black hole go hand in hand with the motion of stars in its galaxy?',
      ],
      [
        'seeds-of-supermassive-black-holes',
        'What seeds supermassive black holes',
        'Origin of supermassive black holes',
        'What did the giant black holes at the centers of galaxies grow from?',
      ],
      [
        'early-quasars',
        'How do the most distant quasars grow',
        'Giant black holes in the early universe',
        'How did some black holes reach billions of solar masses so soon after the Big Bang?',
      ],
      [
        'black-hole-information-paradox',
        'what happens to the informatio',
        'Black hole information paradox',
        'When a black hole evaporates, is what fell into it lost for good?',
      ],
      [
        'firewalls',
        'Firewalls: Do firewalls exist',
        'Black hole firewalls',
        'Would anything crossing the edge of a black hole be burned up at once?',
      ],
      [
        'final-parsec-problem',
        'Final parsec problem',
        'Final parsec problem',
        'How do two giant black holes get close enough to merge?',
      ],
      [
        'structure-of-black-holes',
        'Do black holes have an internal structure',
        'Structure of black holes',
        'Is there more to a black hole than its mass, spin and charge?',
      ],
      [
        'origin-of-merging-black-holes',
        'formation channels behind the binary black hole',
        'Origin of merging black holes',
        'How do the pairs of black holes form that we detect when they merge?',
      ],
    ]),
    ...list('own:solar-system', [
      [
        'planets-beyond-neptune',
        'non-dwarf planets beyond Neptune',
        'Planets beyond Neptune',
        'Is there another large planet in the outer Solar System?',
      ],
      [
        'rotation-of-saturn',
        "rotation rate of Saturn's deep interior",
        'Length of a day on Saturn',
        'How fast does the inside of Saturn turn?',
      ],
      [
        'ridge-of-iapetus',
        'chain of high mountains',
        'Ridge of Iapetus',
        'What made the tall mountain ridge along the equator of this moon of Saturn?',
      ],
      [
        'ibex-ribbon',
        'IBEX ribbon',
        'IBEX ribbon',
        'What causes the bright band that a satellite saw at the edge of the Solar System?',
      ],
      [
        'orbits-beyond-neptune',
        'Why do extreme trans-Neptunian',
        'Stretched orbits beyond Neptune',
        'Why do some of the most distant icy bodies we know have such long, stretched orbits?',
      ],
      [
        'magnetosphere-of-saturn',
        'Why does the magnetosphere of Saturn',
        'Spin of Saturn’s magnetic field',
        'Why does the magnetic field around Saturn turn at nearly the same rate as its clouds?',
      ],
    ]),
    ...list('own:stars', [
      [
        'solar-cycle',
        'How does the Sun generate its periodically',
        'Solar cycle',
        'How does the Sun make a magnetic field that flips about every 11 years?',
      ],
      [
        'maunder-minimum',
        'What caused the Maunder Minimum',
        'Maunder Minimum',
        'Why did sunspots almost vanish for about 70 years in the 17th century?',
      ],
      [
        'coronal-heating',
        "Why is the Sun's corona so much hotter",
        'Coronal heating problem',
        'Why is the outer atmosphere of the Sun so much hotter than its surface?',
      ],
      [
        'fast-magnetic-reconnection',
        'magnetic reconnection effect many orders',
        'Fast magnetic reconnection',
        'Why do magnetic fields in the Sun snap and rejoin much faster than standard theory allows?',
      ],
      [
        'paired-sunspots',
        'sunspots sometimes form in pairs',
        'Paired sunspots',
        'Why do sunspots often come in pairs?',
      ],
      [
        'solar-flares',
        'What is the cause of solar flares',
        'Solar flares',
        'What sets off a solar flare?',
      ],
      [
        'solar-wind',
        'What is the cause of solar wind',
        'Solar wind',
        'What drives the stream of particles that blows from the Sun?',
      ],
      [
        'stellar-mass-spectrum',
        'origin of the stellar mass spectrum',
        'Masses of newborn stars',
        'Why do stars seem to be born with the same mix of masses everywhere?',
      ],
      [
        'supernova-mechanism',
        'Supernova: What is the mechanism',
        'How supernovas explode',
        'How does the collapse of a dying star turn into an explosion?',
      ],
      [
        'p-nuclei',
        'p-nuclei',
        'Origin of p-nuclei',
        'Where are certain rare, proton-rich atoms made?',
      ],
      [
        'tabbys-star',
        'KIC 8462852',
        'Tabby’s Star',
        'Why does the light of this star dip so irregularly?',
      ],
      [
        'cycles-of-other-stars',
        'How do other Sun-like stars generate',
        'Magnetic cycles of other stars',
        'Do other stars like the Sun make their magnetic fields the way the Sun does, with similar cycles?',
      ],
    ]),
    ...list('own:exoplanets', [
      [
        'systems-like-ours',
        'How common are Solar System-like',
        'Planetary systems like ours',
        'How common are planetary systems that look like the Solar System?',
      ],
      [
        'jupiter-mass-binary-objects',
        'JuMBOs',
        'Pairs of free-floating planets',
        'Do planets the size of Jupiter drift through space in pairs, without a star?',
      ],
      [
        'speed-of-planet-formation',
        'Is planetary formation fast or slow',
        'How fast planets form',
        'Do planets form quickly or slowly?',
      ],
    ]),
    ...list('own:space-signals', [
      [
        'fast-radio-bursts',
        'Fast radio bursts',
        'Fast radio bursts',
        'What sends out these flashes of radio waves that last only thousandths of a second?',
      ],
      [
        'ultra-high-energy-cosmic-rays',
        'Oh-My-God particle',
        'Highest-energy cosmic rays',
        'What gives a few particles from space so much more energy than seems possible?',
      ],
      [
        'ultraluminous-x-ray-sources',
        'Ultraluminous X-ray sources',
        'Ultraluminous X-ray sources',
        'What powers objects that shine in X-rays more brightly than a normal star or black hole should?',
      ],
      [
        'galactic-center-gev-excess',
        'Galactic Center GeV excess',
        'Gamma-ray glow at the center of the galaxy',
        'Does the extra gamma-ray light come from dark matter or from many faint pulsars?',
      ],
      [
        'wow-signal',
        'Was this singular event a result',
        'Wow! signal',
        'What caused the strong radio signal that a telescope caught once in 1977?',
      ],
      [
        'infrared-tev-crisis',
        'infrared/TeV crisis',
        'Gamma rays that should not reach us',
        'Why do very energetic gamma rays arrive from far away, when light on their way should stop them?',
      ],
    ]),
    ...list('own:life-beyond-earth', [
      ['life-on-mars', 'life on Mars', 'Life on Mars', 'Is there life on Mars, or was there once?'],
      [
        'life-on-icy-moons',
        "life on Jupiter's moons",
        'Life on the moons of Jupiter',
        'Could there be life in the oceans under the ice of these moons?',
      ],
      [
        'intelligent-life-elsewhere',
        'other intelligent life',
        'Intelligent life elsewhere',
        'Is there intelligent life anywhere else in the universe?',
      ],
    ]),
  ]),
  /** Its entries are articles, some of them about one star or one signal. */
  'Category:Unsolved_problems_in_astronomy': Object.fromEntries([
    ...list('own:solar-system', [
      [
        'faint-young-sun',
        'Faint young Sun paradox',
        'Faint young Sun paradox',
        'How did the early Earth stay warm enough for liquid water when the Sun was much fainter?',
      ],
      [
        'lunar-swirls',
        'Lunar swirls',
        'Lunar swirls',
        'What made the bright, winding patterns on the surface of the Moon?',
      ],
      [
        'lights-on-the-moon',
        'Transient lunar phenomenon',
        'Brief lights on the Moon',
        'Are the short flashes and color changes that people report on the Moon real, and what causes them?',
      ],
    ]),
    ...list('own:stars', [
      [
        'g-dwarf-problem',
        'G-dwarf problem',
        'G-dwarf problem',
        'Why does our part of the galaxy have so few old stars that are poor in heavy elements?',
      ],
      [
        'oconnell-effect',
        "O'Connell effect",
        'O’Connell effect',
        'Why are the two brightest moments of some double stars not equally bright?',
      ],
      [
        'przybylskis-star',
        "Przybylski's Star",
        'Przybylski’s Star',
        'Does this star really hold elements that should have decayed long ago, and how?',
      ],
      [
        'epic-204376071',
        'EPIC 204376071',
        'EPIC 204376071',
        'What hid most of the light of this young star for about a day?',
      ],
      [
        'vvv-wit-07',
        'VVV-WIT-07',
        'VVV-WIT-07',
        'What makes the light of this star fade so deeply and irregularly?',
      ],
      [
        'hd-139139',
        'HD 139139',
        'HD 139139',
        'What caused the 28 short dips in the light of this star, which follow no pattern?',
      ],
      [
        'iptf14hls',
        'IPTF14hls',
        'iPTF14hls',
        'How could this exploding star fade and brighten again several times in about two years?',
      ],
    ]),
    ...list('own:galaxies', [
      [
        'unidentified-infrared-emission',
        'Unidentified infrared emission',
        'Unidentified infrared emission',
        'What kind of matter between the stars gives off this infrared glow?',
      ],
      [
        'baldwin-effect',
        'Baldwin effect',
        'Baldwin effect',
        'Why do brighter quasars have relatively weaker emission lines?',
      ],
    ]),
    ...list('own:cosmology', [
      [
        'cmb-cold-spot',
        'CMB cold spot',
        'Cold spot in the microwave background',
        'What caused a large, unusually cold patch in the oldest light of the universe?',
      ],
      [
        'photon-underproduction-crisis',
        'Photon underproduction crisis',
        'Photon underproduction crisis',
        'Why does there seem to be more ultraviolet light between galaxies than known sources can make?',
      ],
      [
        'modified-newtonian-dynamics',
        'Modified Newtonian dynamics',
        'Modified Newtonian dynamics',
        'Does gravity work differently where it is very weak, so that galaxies need no dark matter?',
      ],
    ]),
    ...list('own:space-signals', [
      [
        'odd-radio-circles',
        'Odd radio circle',
        'Odd radio circles',
        'What are the huge, faint rings in the sky that only radio telescopes see?',
      ],
      [
        'fast-blue-optical-transients',
        'Fast blue optical transient',
        'Fast blue optical transients',
        'What explodes in a blue flash that rises and fades much faster than a normal supernova?',
      ],
      [
        'gpm-j1839-10',
        'GPM J1839',
        'GPM J1839−10',
        'What has sent out a pulse of radio waves about every 22 minutes for decades?',
      ],
    ]),
    ...list('own:life-beyond-earth', [
      [
        'fermi-paradox',
        'Fermi paradox',
        'Fermi paradox',
        'If other civilizations are likely, why have we seen no sign of them?',
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_biology: Object.fromEntries([
    ...list('1105', [
      [
        'origin-of-life',
        'Origin of life',
        'Origin of life',
        'How, where and when did life on Earth begin?',
      ],
      [
        'origin-of-sex',
        'Origin of sexual reproduction',
        'Origin of sex',
        'Why did sexual reproduction evolve in the first place?',
      ],
      [
        'maintenance-of-sex',
        'Maintenance of sexual reproduction',
        'Why sex persists',
        'Why do most animals and plants keep reproducing sexually, when cloning is cheaper?',
      ],
      [
        'origin-of-viruses',
        'Origins of viruses',
        'Origin of viruses',
        'Where did viruses come from, and did they arise more than once?',
      ],
      [
        'origin-of-complex-cells',
        'Origin of Eukaryotes',
        'Origin of complex cells',
        'How did simple cells join to become the kind of cell that animals and plants are made of?',
      ],
      [
        'last-universal-common-ancestor',
        'Last universal common ancestor',
        'Last universal common ancestor',
        'What was the last common ancestor of all living things like?',
      ],
      [
        'lipid-divide',
        'lipid divide',
        'Lipid divide',
        'Why do archaea build their membranes from mirror images of the molecules other life uses?',
      ],
      [
        'paradox-of-the-plankton',
        'Paradox of the plankton',
        'Paradox of the plankton',
        'How can so many kinds of plankton live side by side on so few resources?',
      ],
      [
        'persistence-paradox',
        'Persistence paradox',
        'Persistence paradox',
        'Why do new species so rarely drive the resident ones extinct?',
      ],
      [
        'population-density',
        'What determines population density',
        'What limits populations',
        'What sets how many animals or plants of a kind live in an area?',
      ],
      [
        'earth-as-superorganism',
        'Is the ecosystem a superorganism',
        'Ecosystems as organisms',
        'Does an ecosystem behave like one living thing, or like many separate ones?',
      ],
      [
        'animal-homing',
        'Homing. A satisfactory',
        'How animals find their way home',
        'How do animals return to a place over long distances?',
      ],
      [
        'flocking',
        'Flocking (behavior)',
        'Flocking',
        'How do birds in a flock turn together so quickly?',
      ],
      [
        'monarch-migration',
        'Butterfly migration',
        'Monarch butterfly migration',
        'How do monarch butterflies find a wintering place that only their ancestors have seen?',
      ],
      [
        'gall-inducing-insects',
        'Gall-inducing insects',
        'Insects that make plants grow galls',
        'How do insects make a plant build a home for them?',
      ],
      [
        'coloured-bird-eggs',
        'Brightly colored bird eggs',
        'Brightly colored bird eggs',
        'Why do some birds lay bright eggs that are easy to see?',
      ],
      [
        'forest-rings',
        'Forest rings',
        'Forest rings',
        'What makes the huge rings of thin trees in northern forests?',
      ],
      [
        'star-jelly',
        'Star jelly',
        'Star jelly',
        'What is the clear jelly that people find on grass?',
      ],
      [
        'neanderthal-extinction',
        'Extinction of archaic humans',
        'Extinction of the Neanderthals',
        'Why did Neanderthals and other early humans die out, and not us?',
      ],
    ]),
    ...list('1911', [
      [
        'ediacaran-biota',
        'Ediacaran biota',
        'Ediacaran organisms',
        'What kind of living things were these fossils from before the first clear animals?',
      ],
      [
        'cambrian-explosion',
        'Cambrian explosion',
        'Cambrian explosion',
        'Why did so many kinds of animals appear in so short a time?',
      ],
      [
        'abominable-mystery',
        'abominable mystery',
        'Darwin’s abominable mystery',
        'How did flowering plants arise and spread so fast?',
      ],
      [
        'origin-of-snakes',
        'Origin of snakes',
        'Origin of snakes',
        'Did snakes descend from lizards that burrowed or from lizards that swam?',
      ],
      [
        'origin-of-turtles',
        'Origin of turtles',
        'Origin of turtles',
        'Which reptiles are the closest relatives of turtles?',
      ],
      [
        'paleodictyon',
        'Paleodictyon',
        'Paleodictyon',
        'What makes the honeycomb patterns found in old rocks and on the deep sea floor?',
      ],
      [
        'francevillian-biota',
        'Francevillian biota',
        'Francevillian fossils',
        'Were these two-billion-year-old shapes early life with many cells?',
      ],
      [
        'snowball-earth-and-animals',
        'Snowball Earth',
        'Snowball Earth and early animals',
        'How did worldwide ice ages affect the first animals?',
      ],
      [
        'tully-monster',
        'Tullimonstrum',
        'Tully monster',
        'What kind of animal was this strange fossil from Illinois?',
      ],
      [
        'stegosaur-plates',
        'Stegosaur osteoderms',
        'Plates of Stegosaurus',
        'What were the large plates on the back of this dinosaur for?',
      ],
    ]),
    ...list('1103', [
      [
        'adult-facetotecta',
        'Adult form of Facetotecta',
        'Adult form of Facetotecta',
        'What do the larvae known as y-larvae turn into?',
      ],
      [
        'xenacoelomorpha',
        'Xenacoelomorpha',
        'Place of Xenacoelomorpha among animals',
        'Where do these simple worms belong in the family tree of animals?',
      ],
      [
        'arthropod-head-problem',
        'Arthropod head problem',
        'Arthropod head problem',
        'Which segments make up the heads of insects, spiders and their relatives?',
      ],
      [
        'glycogen-body',
        'Glycogen body',
        'Glycogen body of birds',
        'What is this organ in the spine of birds for?',
      ],
      [
        'vanadocytes',
        'vanadocytes',
        'Blood cells that collect vanadium',
        'Why do some sea squirts store a rare metal in their blood cells?',
      ],
      [
        'basking-shark-ovary',
        'Ovaries of basking sharks',
        'Ovaries of basking sharks',
        'Why does only the right ovary of a basking shark seem to work?',
      ],
    ]),
    ...list('1110', [
      [
        'leaf-size',
        'Why are all leaves the size',
        'Size of leaves',
        'What sets how large or small a leaf can be?',
      ],
    ]),
    ...list('1303', [
      ['homochirality', 'Biological homochirality', 'Handedness of the molecules of life', null],
      [
        'faster-than-diffusion-enzymes',
        'faster-than-diffusion',
        'Enzymes that seem faster than diffusion',
        null,
      ],
      ['protein-folding', 'Protein folding. What is the folding code', 'How proteins fold', null],
      ['rna-folding', 'RNA folding problem', 'RNA folding problem', null],
      ['orphan-receptors', 'orphan receptors', 'What binds to orphan receptors', null],
    ]),
    ...list('1307', [
      ['cell-size', 'Determinants of cell size', 'How cells set their size', null],
      ['golgi-transport', 'Golgi apparatus', 'Transport through the Golgi apparatus', null],
    ]),
    ...list('1302', [
      ['biological-aging', 'Why does biological aging occur', 'Why living things age', null],
    ]),
    ...list('1309', [
      [
        'organ-size',
        'How do organs grow to the correct',
        'How organs reach the right size and shape',
        null,
      ],
    ]),
    ...list('1314', [
      ['handedness', 'Handedness', 'Handedness', null],
      ['yawning', 'Yawning', 'Why we yawn', null],
      ['blood-types', 'Why are there blood types', 'Why there are blood types', null],
      ['photic-sneeze', 'Photic sneeze effect', 'Photic sneeze effect', null],
      ['human-pheromones', 'Human sex pheromones', 'Human pheromones', null],
      [
        'falling-body-temperature',
        'Decline in average human body temperature',
        'Falling human body temperature since the 19th century',
        null,
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_neuroscience: Object.fromEntries([
    ...list('2805', [
      [
        'neural-basis-of-consciousness',
        'neural basis of subjective experience',
        'Neural basis of consciousness',
        null,
      ],
      ['binding-problem', 'Binding problem', 'Binding problem', null],
      ['neural-basis-of-self', 'neural basis of self', 'Neural basis of the self', null],
      [
        'function-of-consciousness',
        'is the function of consciousness',
        'Function of consciousness',
        null,
      ],
      ['animal-consciousness', 'Animal consciousness', 'Animal consciousness', null],
      ['near-death-experiences', 'near-death experiences', 'Near-death experiences', null],
      ['modularity-of-mind', 'Modularity of mind', 'Modularity of mind', null],
      [
        'memory-storage',
        'Where do our memories get stored',
        'Storage and recall of memories',
        null,
      ],
      ['language-in-the-brain', 'How is it implemented neurally', 'Language in the brain', null],
      ['function-of-sleep', 'biological function of sleep', 'Function of sleep', null],
      ['dreaming', 'Why do we dream', 'Dreaming', null],
      ['neuroscience-of-free-will', 'neuroscience of free will', 'Neuroscience of free will', null],
    ]),
    ...list('2804', [
      [
        'neuroplasticity-in-adults',
        'How plastic is the mature brain',
        'Plasticity of the adult brain',
        null,
      ],
      ['synaptic-tagging', 'synaptic tagging', 'Molecule behind synaptic tagging', null],
      ['neural-code', 'What is the neural code', 'Neural code', null],
      ['spike-timing', 'precise timing of action potentials', 'Timing of nerve signals', null],
      ['cortical-columns', 'cortical columns', 'What cortical columns compute', null],
      [
        'general-anesthetics',
        'How do general anesthetics work',
        'How general anesthetics work',
        null,
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_chemistry: Object.fromEntries([
    ...list('1606', [
      [
        'room-temperature-superconductors',
        'transition temperature of high-temperature superconductors',
        'Room-temperature superconductors',
        'Can a material carry electricity without loss at room temperature?',
      ],
      [
        'chemistry-of-transactinides',
        'chemistry of the trans-actinides',
        'Chemistry of the heaviest elements',
        'How do the heaviest elements react, when their electrons move close to the speed of light?',
      ],
      [
        'end-of-the-periodic-table',
        'beyond Z=137',
        'End of the periodic table',
        'Is there a heaviest possible element?',
      ],
      [
        'nuclear-quantum-effects-in-water',
        'nuclear quantum effect of hydrogen',
        'Quantum effects in water',
        'How much of the odd behavior of water comes from the quantum nature of its hydrogen?',
      ],
    ]),
    ...list('1603', [
      [
        'lithium-air-battery',
        'lithium–air battery',
        'Practical lithium–air battery',
        'Can a battery that breathes air be recharged often enough to be useful?',
      ],
      [
        'electrochemical-organic-synthesis',
        'electrochemical cell reliably perform',
        'Making organic compounds with electricity',
        'Can organic reactions be run reliably by electric current instead of reagents?',
      ],
    ]),
    ...list('1605', [
      [
        'on-water-reactions',
        'water-organic interface',
        'Faster reactions at the surface of water',
        'Why do some organic reactions speed up where water meets oil?',
      ],
      [
        'aryl-diazonium-mechanism',
        'aryl diazonium salts',
        'How aryl diazonium salts react',
        'When these salts lose nitrogen, do they go through a charged particle or a radical?',
      ],
      [
        'arbitrary-quaternary-carbon',
        'quaternary carbon atom with arbitrary',
        'Building any quaternary carbon',
        'Can chemists attach any four different groups to a carbon atom, in the arrangement they want?',
      ],
      [
        'predicting-reactions-from-structure',
        'machine learning models accurately predict the reactivity',
        'Predicting reactions from structure alone',
        'Can a computer foresee how a new organic reaction will go from the drawing of its molecules?',
      ],
    ]),
    ...list('1604', [
      [
        'phi-bond',
        'phi bond',
        'Phi bond',
        'Is there a molecule that surely holds this kind of bond?',
      ],
      [
        'alternative-to-kroll-process',
        'Kroll process',
        'Cheaper titanium',
        'Can titanium be made with less labor and energy than today?',
      ],
      [
        'stable-nitrogen-allotropes',
        'metastable allotropes',
        'New forms of nitrogen',
        'Can nitrogen exist in another form than the gas in air under everyday conditions?',
      ],
      [
        'artificial-photosynthesis',
        'artificial photosynthesis make any',
        'Artificial photosynthesis',
        'Can sunlight, water and air be turned into fuel, as plants do?',
      ],
      [
        'stable-frameworks-in-water',
        'long-term hydrolytic stability',
        'Metal-organic frameworks that survive water',
        'Can these sponge-like crystals last in damp air for as long as industry needs?',
      ],
    ]),
    ...list('1503', [
      [
        'ammonia-at-room-temperature',
        'ammonia synthesis',
        'Making ammonia at room temperature',
        'Is there a way to make ammonia on a large scale at room temperature and normal air pressure?',
      ],
    ]),
    ...list('1506', [
      [
        'direct-carbon-capture',
        'direct carbon capture economical',
        'Affordable carbon capture from air',
        'Can chemistry make it cheap enough to take carbon dioxide out of the air?',
      ],
    ]),
    ...list('1602', [
      [
        'single-molecule-detection',
        'Can single-molecule detection',
        'Detecting single molecules without a glow',
        'Can one molecule that does not glow be found in something as messy as blood?',
      ],
      [
        'calibration-free-sensors',
        'calibration-free sensors',
        'Sensors that need no calibration',
        'Can a chemical sensor stay accurate anywhere without being adjusted?',
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_geoscience: Object.fromEntries([
    ...list('1908', [
      [
        'theia-impact',
        'hypothesized planet of Theia',
        'How the Moon formed',
        'Did a planet strike the young Earth and make the Moon?',
      ],
      [
        'heat-balance-of-earth',
        'long-term heat balance of Earth',
        'Heat inside the Earth',
        'How has the inside of the Earth cooled since it formed, and what keeps it hot?',
      ],
      [
        'mantle-structure',
        '660 km discontinuity',
        'Structure of the mantle',
        'What is the boundary 660 km down, and how does the rock around it flow?',
      ],
      [
        'core-light-elements',
        'light alloying elements',
        'Light elements in the Earth’s core',
        'What is mixed into the iron of the outer core?',
      ],
      [
        'core-mantle-boundary',
        'Gutenberg discontinuity',
        'Boundary between core and mantle',
        'What is the uneven layer between the core and the mantle made of?',
      ],
      [
        'chandler-wobble',
        'Chandler wobble',
        'Chandler wobble',
        'What keeps the axis of the Earth wobbling every 433 days?',
      ],
    ]),
    ...list('1907', [
      [
        'granite-space-problem',
        'granite magma chambers',
        'Space problem of granite',
        'How do huge bodies of molten granite find room in solid crust?',
      ],
    ]),
    ...list('1904', [
      [
        'landscapes-as-climate-record',
        'derive past tectonic and climatic',
        'Reading the past from landscapes',
        'Can the shape of the land today tell us about climate and mountain building millions of years ago?',
      ],
      [
        'old-mountains-persist',
        'peneplanation or retrogressive erosion',
        'Why old mountains still stand',
        'Why have ranges such as the Urals not worn flat?',
      ],
      [
        'laws-of-erosion',
        'erosion and transport laws',
        'Laws of erosion',
        'Which rules decide how fast rivers, wind and ice wear down the land?',
      ],
    ]),
    ...list('1902', [
      [
        'storm-tracks',
        'dynamics of storm tracks',
        'Storm tracks',
        'What decides the paths that storms take?',
      ],
      [
        'number-of-tropical-cyclones',
        'number of tropical cyclones',
        'Number of tropical cyclones',
        'Why are there about 90 tropical cyclones a year, and not many more or fewer?',
      ],
      [
        'equatorial-oscillations',
        'oscillations in equatorial climate',
        'El Niño and other tropical cycles',
        'What drives the swings in tropical oceans and winds, and why are they hard to predict?',
      ],
      [
        'skyquakes',
        'What are skyquakes',
        'Skyquakes',
        'What makes the loud booms that people hear from a clear sky?',
      ],
      [
        'hessdalen-lights',
        'Hessdalen lights',
        'Hessdalen lights',
        'What are the lights seen over a valley in Norway?',
      ],
    ]),
    ...list('1910', [
      [
        'recovery-of-ocean-acidification',
        'deep-ocean acidification',
        'Recovery of an acidified ocean',
        'How long would the deep ocean need to recover once carbon dioxide falls?',
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_economics: Object.fromEntries([
    ...list('2002', [
      [
        'cambridge-capital-controversy',
        'Cambridge capital controversy',
        'Cambridge capital controversy',
        'Can all the machines and buildings of an economy be added up into one amount of capital?',
      ],
      [
        'transformation-problem',
        'Transformation problem',
        'Transformation problem',
        'How would the prices of goods follow from the labor in them, as Marx held?',
      ],
      [
        'revealed-preference',
        'Revealed preference',
        'Revealed preference',
        'Does what people buy show what they really want?',
      ],
      [
        'unified-human-biases',
        'Unified models of human biases',
        'One theory of human biases',
        'Is there one model that explains the many ways in which people depart from cool calculation?',
      ],
      [
        'home-bias-in-trade',
        'Home bias in trade puzzle',
        'Home bias in trade',
        'Why do regions trade so much more within their country than across a border?',
      ],
      [
        'backus-kehoe-kydland',
        'Kydland puzzle',
        'Backus–Kehoe–Kydland puzzle',
        'Why does spending in different countries move together less than their output does?',
      ],
      [
        'feldstein-horioka',
        'Horioka puzzle',
        'Feldstein–Horioka puzzle',
        'Why do savings mostly stay in their own country, when money can move freely?',
      ],
      [
        'purchasing-power-parity',
        'PPP Puzzle',
        'Purchasing power parity puzzle',
        'Why do exchange rates stray so far, and for so long, from what prices suggest?',
      ],
      [
        'exchange-rate-disconnect',
        'exchange rate disconnect puzzle',
        'Exchange rate disconnect',
        'Why do exchange rates seem to have so little to do with the rest of the economy?',
      ],
    ]),
    ...list('2003', [
      [
        'equity-premium-puzzle',
        'Equity premium puzzle',
        'Equity premium puzzle',
        'Why have stocks paid so much more than safe bonds?',
      ],
      [
        'dividend-puzzle',
        'Dividend puzzle',
        'Dividend puzzle',
        'Why do investors reward companies for paying dividends that are taxed more than gains?',
      ],
      [
        'equity-home-bias',
        'Equity home bias puzzle',
        'Equity home bias',
        'Why do people hold so few foreign stocks?',
      ],
      [
        'better-option-pricing',
        'binomial options pricing',
        'Better pricing of options',
        'Is there a model of option prices that fits how markets really move?',
      ],
    ]),
  ]),
  List_of_unsolved_problems_in_statistics: Object.fromEntries(
    list('1804', [
      [
        'systematic-errors',
        'detect and correct for systematic errors',
        'Finding systematic errors',
        'How can a study notice errors that push every measurement the same way?',
      ],
      [
        'graybill-deal-estimator',
        'Deal estimator',
        'Graybill–Deal estimator',
        'Is this way to combine two samples into one average ever beaten in every case?',
      ],
      [
        'dependent-p-values',
        'independent p-values',
        'Combining dependent test results',
        'How should results be pooled when the tests are not independent?',
      ],
      [
        'behrens-fisher-problem',
        'Fisher problem',
        'Behrens–Fisher problem',
        'What is the best test of whether two averages differ when the spread of each group is unknown?',
      ],
      [
        'multiple-comparisons',
        'Multiple comparisons',
        'Multiple comparisons',
        'How should many tests at once be corrected without missing real effects?',
      ],
      [
        'sampling-of-species',
        'Sampling of species problem',
        'Sampling of species problem',
        'How should a probability change when something nobody expected turns up?',
      ],
      [
        'doomsday-argument',
        'Doomsday argument',
        'Doomsday argument',
        'Can the number of people born so far tell us how long humanity will last?',
      ],
    ]),
  ),
  List_of_unsolved_problems_in_information_theory: Object.fromEntries(
    list('1705', [
      [
        'capacity-of-a-network',
        'Capacity of a network',
        'Capacity of a wireless network',
        'How much information can a wireless network carry at most?',
      ],
      [
        'capacity-of-the-broadcast-channel',
        'Capacity of the broadcast channel',
        'Capacity of the broadcast channel',
        'How much can one sender tell many receivers at once?',
      ],
      [
        'capacity-of-the-interference-channel',
        'Capacity of the interference channel',
        'Capacity of the interference channel',
        'How much can two pairs communicate when they disturb each other?',
      ],
      [
        'capacity-of-the-two-way-channel',
        'Capacity of the two-way channel',
        'Capacity of the two-way channel',
        'How much can two sides say when both talk at the same time?',
      ],
      [
        'capacity-of-aloha',
        'Capacity of ALOHA',
        'Capacity of ALOHA',
        'How much can a shared radio channel carry when everybody sends at random?',
      ],
      [
        'capacity-of-the-queue-channel',
        'Capacity of the queue channel',
        'Capacity of the queue channel',
        'Does it help the sender to see when messages leave a queue?',
      ],
      [
        'lossy-distributed-source-coding',
        'Lossy distributed source coding',
        'Compressing related data in separate places',
        'How far can two related sources be compressed when the compressors cannot talk to each other?',
      ],
    ]),
  ),
  // Most of mathematics comes from other sources. These had no page when a proof of
  // them was claimed on 2026-12-29 or 2026-12-31.
  List_of_unsolved_problems_in_mathematics: {
    'grand-riemann-hypothesis': {
      find: 'Grand Riemann hypothesis',
      title: 'Grand Riemann hypothesis',
      question: 'Do the nontrivial zeros of every automorphic L-function lie on the critical line?',
      subfield: 'msc:11',
    },
    'selberg-eigenvalue': {
      find: "Selberg's 1/4 conjecture",
      title: 'Selberg’s 1/4 conjecture',
      question:
        'Is every eigenvalue above zero of the Laplace operator on a congruence surface at least 1/4?',
      subfield: 'msc:11',
      names: ['Selberg eigenvalue conjecture'],
    },
    'ramanujan-petersson': {
      find: 'Ramanujan–Petersson conjecture',
      title: 'Ramanujan–Petersson conjecture for GL(n)',
      question:
        'Do the numbers that describe a cuspidal automorphic form on GL(n) always stay as small as they can be, at every prime?',
      subfield: 'msc:11',
      names: ['Generalized Ramanujan conjecture'],
    },
    'fontaine-mazur': {
      find: 'Fontaine–Mazur conjecture',
      title: 'Fontaine–Mazur conjecture',
      question:
        'Does every Galois representation that looks as if it came from geometry really come from geometry?',
      subfield: 'msc:11',
    },
  },
  Langlands_program: {
    'langlands-reciprocity': {
      // The heading of the part about it.
      find: '#Reciprocity',
      title: 'Langlands reciprocity for GL(n)',
      question:
        'Can the symmetries of equations (Galois representations) always be matched with highly symmetric functions (automorphic forms) on GL(n), and the other way round?',
      subfield: 'msc:11',
      names: ['Langlands program', 'Langlands conjectures', 'Langlands correspondence'],
    },
  },
  List_of_philosophical_problems: Object.fromEntries([
    ...list('1211', [
      [
        'gettier-problem',
        '#Gettier_problem',
        'Gettier problem',
        'If a belief is true and well founded, is it always knowledge?',
      ],
      [
        'problem-of-the-criterion',
        '#Problem_of_the_criterion',
        'Problem of the criterion',
        'How can we tell what we know before we know how to tell?',
      ],
      [
        'problem-of-induction',
        '#Problem_of_induction',
        'Problem of induction',
        'Why should the future be like the past?',
      ],
      [
        'molyneux-problem',
        '#Molyneux_problem',
        'Molyneux’s problem',
        'Would somebody born blind who gains sight know a cube from a ball by looking?',
      ],
      [
        'munchhausen-trilemma',
        '#Münchhausen_trilemma',
        'Münchhausen trilemma',
        'Can anything be proved without going in circles, going on forever or stopping at a belief?',
      ],
      [
        'something-rather-than-nothing',
        '#Why_there_is_something',
        'Why there is something rather than nothing',
        'Why does anything exist at all?',
      ],
      [
        'problem-of-universals',
        '#Problem_of_universals',
        'Problem of universals',
        'Does “redness” exist by itself, or only red things?',
      ],
      [
        'principle-of-individuation',
        '#Principle_of_individuation',
        'Principle of individuation',
        'What makes a thing this one and not another?',
      ],
      [
        'sorites-paradox',
        '#Sorites_paradox',
        'Sorites paradox',
        'If grains are taken from a heap one by one, when does it stop being a heap?',
      ],
      [
        'ship-of-theseus',
        '#Theseus_paradox',
        'Ship of Theseus',
        'If every part of a ship is replaced, is it still the same ship?',
      ],
      [
        'counterfactuals',
        '#Counterfactuals',
        'Counterfactuals',
        'What makes a statement about what would have happened true?',
      ],
      [
        'material-implication',
        '#Material_implication',
        'Material implication',
        'Does “if” in everyday speech mean what logic says it means?',
      ],
      [
        'mind-body-problem',
        '#Mind–body_problem',
        'Mind–body problem',
        'How are mind and body connected?',
      ],
      [
        'hard-problem-of-consciousness',
        '#Hard_problem_of_consciousness',
        'Hard problem of consciousness',
        'Why does it feel like something to have a working brain?',
      ],
      [
        'thinking-machines',
        '#Cognition_and_AI',
        'Thinking machines',
        'Can a machine have a mind, and how would we know?',
      ],
      [
        'personal-identity',
        '#Personal_identity',
        'Personal identity',
        'What makes you the same person as years ago?',
      ],
      [
        'mathematical-objects',
        '#Mathematical_objects',
        'Mathematical objects',
        'Are numbers discovered or invented?',
      ],
      [
        'existence-of-god',
        '#Existence_of_God',
        'Existence of God',
        'Can it be shown that God exists, or does not?',
      ],
      [
        'moral-luck',
        '#Moral_luck',
        'Moral luck',
        'Can people be to blame for what was only bad luck?',
      ],
      [
        'moral-knowledge',
        '#Moral_knowledge',
        'Moral knowledge',
        'Can anybody know that something is right or wrong, and how?',
      ],
    ]),
    ...list('1207', [
      [
        'demarcation-problem',
        '#Demarcation_problem',
        'Demarcation problem',
        'What separates science from what only looks like it?',
      ],
      [
        'scientific-realism',
        '#Realism',
        'Scientific realism',
        'Do good theories describe the world as it is, or only predict what we see?',
      ],
    ]),
  ]),
  Undeciphered_writing_systems: Object.fromEntries(
    list('own:writing-systems', [
      ['indus-script', 'Indus script –', 'Indus script', null],
      ['proto-elamite', 'Proto-Elamite script –', 'Proto-Elamite', null],
      ['byblos-syllabary', 'Byblos syllabary –', 'Byblos syllabary', null],
      ['khitan-scripts', 'Khitan large script and', 'Khitan scripts', null],
      ['ba-shu-scripts', 'Shu scripts –', 'Ba–Shu scripts', null],
      ['singapore-stone', 'Singapore Stone –', 'Singapore Stone', null],
      ['issyk-inscription', 'Issyk inscription –', 'Issyk inscription', null],
      ['vinca-symbols', 'Vinča symbols –', 'Vinča symbols', null],
      ['cretan-hieroglyphs', 'Cretan hieroglyphs –', 'Cretan hieroglyphs', null],
      ['linear-a', 'Linear A –', 'Linear A', null],
      ['phaistos-disc', 'Phaistos Disc –', 'Phaistos Disc', null],
      ['cypro-minoan', 'Cypro-Minoan syllabary –', 'Cypro-Minoan syllabary', null],
      [
        'southwest-paleohispanic',
        'Southwest Paleohispanic script –',
        'Southwest Paleohispanic script',
        null,
      ],
      ['sitovo-inscription', 'Sitovo inscription –', 'Sitovo inscription', null],
      ['rohonc-codex', 'Rohonc Codex –', 'Rohonc Codex', null],
      ['voynich-manuscript', 'Voynich manuscript –', 'Voynich manuscript', null],
      ['wadi-el-hol', 'Wadi el-Hol inscriptions –', 'Wadi el-Hol inscriptions', null],
      ['quipu', 'Quipu –', 'Quipu', null],
      ['zapotec', 'Zapotec hieroglyphs –', 'Zapotec writing', null],
      ['isthmian', 'Isthmian (Epi-Olmec) hieroglyphs –', 'Isthmian script', null],
      ['rongorongo', 'Rongorongo –', 'Rongorongo', null],
    ]),
  ),
  List_of_unsolved_historical_mysteries_and_proposed_explanations: Object.fromEntries(
    list('own:historical-events', [
      [
        'sea-peoples',
        'Sea Peoples',
        'Sea Peoples',
        'Who were the raiders that attacked Egypt around 1200 BC, and where did they come from?',
      ],
      [
        'princes-in-the-tower',
        'Princes in the Tower',
        'Princes in the Tower',
        'What happened to the two sons of King Edward IV of England?',
      ],
      [
        'man-in-the-iron-mask',
        'Iron Mask',
        'Man in the Iron Mask',
        'Who was the prisoner whose face Louis XIV of France kept hidden?',
      ],
      [
        'kaspar-hauser',
        'Kaspar Hauser',
        'Kaspar Hauser',
        'Where did the boy who appeared in Nuremberg in 1828 come from?',
      ],
      [
        'jack-the-ripper',
        'Jack the Ripper',
        'Jack the Ripper',
        'Who committed the Whitechapel murders of 1888?',
      ],
      [
        'ninth-legion',
        'Fate of the Ninth Legion',
        'Lost Ninth Legion',
        'When and how did this Roman legion cease to exist?',
      ],
      [
        'roanoke-colony',
        'Roanoke',
        'Lost colony of Roanoke',
        'What happened to the English settlers who vanished before 1590?',
      ],
      [
        'franklin-expedition',
        'lost expedition',
        'Franklin’s lost expedition',
        'What killed the crews that looked for the Northwest Passage in 1845?',
      ],
      [
        'mary-celeste',
        'Mary Celeste',
        'Mary Celeste',
        'Why did everybody leave a ship that was still fit to sail?',
      ],
      [
        'flannan-isles',
        'Flannan Isles',
        'Flannan Isles lighthouse keepers',
        'What happened to three men who disappeared from their lighthouse in 1900?',
      ],
      [
        'amelia-earhart',
        'Amelia Earhart',
        'Amelia Earhart',
        'Where did the pilot and Fred Noonan come down in 1937?',
      ],
      [
        'death-of-alexander',
        'Death of Alexander the Great',
        'Death of Alexander the Great',
        'What did Alexander die of?',
      ],
      [
        'dancing-plague',
        'Dancing plague',
        'Dancing plague of 1518',
        'Why did hundreds of people in Strasbourg dance for days?',
      ],
      [
        'land-of-punt',
        'Punt',
        'Land of Punt',
        'Where was the country that ancient Egypt sailed to for incense and gold?',
      ],
      [
        'tomb-of-alexander',
        'Tomb of Alexander the Great',
        'Tomb of Alexander the Great',
        'Where was Alexander buried, and what became of the tomb?',
      ],
      [
        'tomb-of-cleopatra',
        'Tomb of Antony and Cleopatra',
        'Tomb of Antony and Cleopatra',
        'Where are Cleopatra and Mark Antony buried?',
      ],
      [
        'roman-dodecahedra',
        'dodecahedr',
        'Roman dodecahedra',
        'What were these hollow bronze objects with twelve sides used for?',
      ],
      [
        'tomb-of-genghis-khan',
        'Genghis Khan',
        'Tomb of Genghis Khan',
        'Where is Genghis Khan buried?',
      ],
      [
        'amber-room',
        'Amber Room',
        'Amber Room',
        'What became of the amber panels taken from a Russian palace in the Second World War?',
      ],
    ]),
  ),
};
