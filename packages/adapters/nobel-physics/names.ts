import type { NobelEntry } from '@whatssettled/adapter-kit';

/**
 * What each prize for a discovery or a theory answered, in our own words, by year and
 * first laureate. Claude wrote these on 2026-12-24. Prizes for inventions and methods are
 * left out, and so is 1938: the "new elements" it names turned out to be something else.
 * A prize from after this list needs no entry.
 */
export const LISTED_UNTIL = 2026;

export const ENTRIES: Readonly<Record<string, NobelEntry>> = {
  '1901-1': {
    title: 'X-rays',
    question: 'Can invisible rays pass through solid matter and leave an image behind it?',
    subfield: '3108',
  },
  '1902-2': {
    title: 'Splitting of spectral lines by magnetism',
    question: 'Does a magnet change the light that atoms give off?',
    subfield: '3107',
  },
  '1903-4': {
    title: 'Natural radioactivity',
    question: 'Do some materials give off radiation by themselves, with nothing to set it off?',
    subfield: '3108',
  },
  '1904-8': {
    title: 'Argon in the air',
    question: 'Is there an unknown gas in ordinary air?',
    subfield: '3107',
  },
  '1905-9': {
    title: 'Cathode rays',
    question: 'What are the rays that stream from the negative end of a vacuum tube?',
    subfield: '3106',
  },
  '1906-10': {
    title: 'How gases conduct electricity',
    question: 'What carries an electric current through a gas?',
    subfield: '3107',
  },
  '1910-15': {
    title: 'Equation of state for gases and liquids',
    question: 'Can one equation describe how both a gas and a liquid respond to pressure and heat?',
    subfield: '3109',
  },
  '1911-16': {
    title: 'Laws of heat radiation',
    question: 'How does the light of a glowing body depend on its temperature?',
    subfield: 'own:general-physics',
  },
  '1913-18': {
    title: 'Matter at very low temperatures',
    question: 'How does matter behave near absolute zero, and can helium be made liquid?',
    subfield: '3104',
  },
  '1914-19': {
    title: 'Diffraction of X-rays by crystals',
    question: 'Are X-rays waves, and are crystals regular lattices of atoms?',
    subfield: '3104',
  },
  '1915-20': {
    title: 'Crystal structure from X-rays',
    question: 'How are the atoms in a crystal arranged?',
    subfield: '3104',
  },
  '1917-22': {
    title: 'Characteristic X-rays of the elements',
    question: 'Does each chemical element give off X-rays of its own?',
    subfield: '3107',
  },
  '1918-23': {
    title: 'Energy quanta',
    question: 'Is energy given off and taken up in packets of a fixed size?',
    subfield: 'own:general-physics',
  },
  '1919-24': {
    title: 'Splitting of spectral lines by electric fields',
    question: 'Does an electric field change the light that atoms give off?',
    subfield: '3107',
  },
  '1921-26': {
    title: 'Law of the photoelectric effect',
    question: 'Why does light knock electrons out of a metal only above a certain frequency?',
    subfield: '3107',
  },
  '1922-27': {
    title: 'Structure of the atom',
    question:
      'How are electrons arranged in an atom, and why does it give off only certain colors?',
    subfield: '3107',
  },
  '1923-28': {
    title: 'Charge of the electron',
    question: 'Does electric charge come in units of one fixed size, and how large is it?',
    subfield: '3106',
  },
  '1925-30': {
    title: 'Impact of an electron on an atom',
    question: 'Can an atom take up only certain amounts of energy from an electron that hits it?',
    subfield: '3107',
  },
  '1926-32': {
    title: 'Matter is made of atoms',
    question: 'Is matter really made of separate atoms and molecules?',
    subfield: '3109',
  },
  '1927-33': {
    title: 'Compton effect',
    question: 'Does light hit an electron like a particle, and lose energy to it?',
    subfield: '3107',
  },
  '1928-35': {
    title: 'Electrons from hot metals',
    question:
      'How does the number of electrons that a hot metal gives off depend on its temperature?',
    subfield: '3104',
  },
  '1929-36': {
    title: 'Wave nature of electrons',
    question: 'Do particles such as electrons also behave as waves?',
    subfield: 'own:general-physics',
  },
  '1930-37': {
    title: 'Raman effect',
    question: 'Does light change color when molecules scatter it?',
    subfield: '3107',
  },
  '1932-38': {
    title: 'Quantum mechanics',
    question: 'Is there a consistent theory of how atoms behave?',
    subfield: 'own:general-physics',
  },
  '1933-39': {
    title: 'New forms of atomic theory',
    question: 'Which equations describe an electron in an atom, also near the speed of light?',
    subfield: 'own:general-physics',
  },
  '1935-41': {
    title: 'Neutron',
    question: 'Is there a particle without charge inside the atomic nucleus?',
    subfield: '3106',
  },
  '1936-42': {
    title: 'Cosmic rays',
    question: 'Does radiation reach the Earth from space?',
    subfield: 'own:space-signals',
  },
  '1936-43': {
    title: 'Positron',
    question: 'Is there a particle like the electron with the opposite charge?',
    subfield: '3106',
  },
  '1937-44': {
    title: 'Diffraction of electrons by crystals',
    question: 'Do electrons show the pattern of waves when they pass through a crystal?',
    subfield: '3104',
  },
  '1943-48': {
    title: 'Magnetic moment of the proton',
    question: 'How strong a magnet is a proton?',
    subfield: '3106',
  },
  '1945-50': {
    title: 'Exclusion principle',
    question: 'Why do the electrons of an atom not all fall into the lowest state?',
    subfield: 'own:general-physics',
  },
  '1947-52': {
    title: 'Appleton layer',
    question: 'What in the upper atmosphere sends radio waves back to Earth?',
    subfield: 'own:general-physics',
  },
  '1949-54': {
    title: 'Prediction of mesons',
    question: 'What carries the force that holds a nucleus together?',
    subfield: '3106',
  },
  '1951-56': {
    title: 'Splitting nuclei with accelerated particles',
    question: 'Can particles sped up in a laboratory change one element into another?',
    subfield: '3106',
  },
  '1954-61': {
    title: 'Statistical meaning of the wavefunction',
    question: 'What does the wavefunction of quantum mechanics tell us?',
    subfield: 'own:general-physics',
  },
  '1955-63': {
    title: 'Fine structure of the hydrogen spectrum',
    question: 'Does the hydrogen spectrum differ slightly from what the Dirac equation gives?',
    subfield: '3107',
  },
  '1955-64': {
    title: 'Magnetic moment of the electron',
    question: 'Is the electron a slightly stronger magnet than the Dirac equation gives?',
    subfield: '3107',
  },
  '1956-65': {
    title: 'Transistor effect',
    question: 'Can a small current in a semiconductor control a larger one?',
    subfield: '3104',
  },
  '1957-68': {
    title: 'Parity violation',
    question: 'Do the laws of nature treat left and right alike?',
    subfield: '3106',
  },
  '1958-70': {
    title: 'Cherenkov effect',
    question: 'Why does water glow blue around strong radioactive sources?',
    subfield: '3107',
  },
  '1959-72': {
    title: 'Antiproton',
    question: 'Does the proton have an antiparticle?',
    subfield: '3106',
  },
  '1961-75': {
    title: 'Structure of the nucleons',
    question: 'Do protons and neutrons have a size and an inner structure?',
    subfield: '3106',
  },
  '1961-76': {
    title: 'Mössbauer effect',
    question: 'Can a nucleus in a solid give off gamma rays without recoil?',
    subfield: '3106',
  },
  '1962-77': {
    title: 'Theory of liquid helium',
    question: 'Why does liquid helium flow without friction near absolute zero?',
    subfield: '3104',
  },
  '1963-78': {
    title: 'Symmetry in nuclei and particles',
    question: 'What do symmetries tell us about nuclei and particles?',
    subfield: '3106',
  },
  '1963-79': {
    title: 'Shell structure of nuclei',
    question: 'Why are nuclei with certain numbers of protons or neutrons especially stable?',
    subfield: '3106',
  },
  '1965-84': {
    title: 'Quantum electrodynamics',
    question:
      'Can quantum theory and relativity together describe light and electrons without giving infinite answers?',
    subfield: '3106',
  },
  '1967-88': {
    title: 'Where stars get their energy',
    question: 'What makes the Sun and the stars shine?',
    subfield: 'own:stars',
  },
  '1968-89': {
    title: 'Resonance states of particles',
    question: 'Are there many more short-lived particles than those that make up ordinary matter?',
    subfield: '3106',
  },
  '1969-90': {
    title: 'Classification of elementary particles',
    question: 'Is there an order behind the many particles that feel the strong force?',
    subfield: '3106',
  },
  '1970-91': {
    title: 'Magnetohydrodynamics',
    question: 'How do magnetic fields and electrically conducting fluids move each other?',
    subfield: 'own:general-physics',
  },
  '1970-92': {
    title: 'Antiferromagnetism and ferrimagnetism',
    question: 'Can neighboring atoms in a solid line up as opposite magnets?',
    subfield: '3104',
  },
  '1972-66': {
    title: 'Theory of superconductivity',
    question: 'Why do some metals lose all electrical resistance in the cold?',
    subfield: '3104',
  },
  '1973-97': {
    title: 'Tunneling in semiconductors and superconductors',
    question:
      'Can electrons in a solid pass through a barrier that they do not have the energy to cross?',
    subfield: '3104',
  },
  '1973-99': {
    title: 'Josephson effects',
    question: 'What happens when a supercurrent meets a thin barrier?',
    subfield: '3104',
  },
  '1974-100': {
    title: 'Pulsars',
    question: 'Are there stars that send out regular radio pulses?',
    subfield: 'own:stars',
  },
  '1975-102': {
    title: 'Structure of the atomic nucleus',
    question: 'Why are some nuclei not round?',
    subfield: '3106',
  },
  '1976-105': {
    title: 'J/ψ particle',
    question: 'Is there a fourth kind of quark?',
    subfield: '3106',
  },
  '1977-107': {
    title: 'Electrons in magnetic and disordered solids',
    question: 'How do electrons move in glass and other solids without order, and in magnets?',
    subfield: '3104',
  },
  '1978-111': {
    title: 'Cosmic microwave background',
    question: 'Is there radiation left over from the early universe?',
    subfield: 'own:cosmology',
  },
  '1979-113': {
    title: 'Electroweak theory',
    question: 'Are the weak force and electromagnetism two sides of one force?',
    subfield: '3106',
  },
  '1980-116': {
    title: 'CP violation',
    question:
      'Would the laws of nature stay the same if matter became antimatter, seen in a mirror?',
    subfield: '3106',
  },
  '1982-121': {
    title: 'Theory of phase transitions',
    question: 'Why do very different materials behave alike close to a phase transition?',
    subfield: '3109',
  },
  '1983-122': {
    title: 'Structure and evolution of the stars',
    question: 'What decides how a star lives and how it ends?',
    subfield: 'own:stars',
  },
  '1983-123': {
    title: 'Origin of the chemical elements',
    question: 'Where do the chemical elements come from?',
    subfield: 'own:stars',
  },
  '1984-124': {
    title: 'W and Z particles',
    question: 'Are there particles that carry the weak force?',
    subfield: '3106',
  },
  '1985-126': {
    title: 'Quantum Hall effect',
    question: 'Does the Hall resistance of a thin layer change only in exact steps?',
    subfield: '3104',
  },
  '1987-130': {
    title: 'Superconductivity in ceramics',
    question: 'Can a ceramic be a superconductor, at a higher temperature than any metal?',
    subfield: '3104',
  },
  '1988-132': {
    title: 'Muon neutrino',
    question: 'Is there more than one kind of neutrino?',
    subfield: '3106',
  },
  '1990-138': {
    title: 'Evidence for quarks',
    question: 'Are there smaller, hard particles inside protons and neutrons?',
    subfield: '3106',
  },
  '1991-141': {
    title: 'Order in liquid crystals and polymers',
    question:
      'Do the rules for order in simple systems also hold for liquid crystals and polymers?',
    subfield: '3104',
  },
  '1993-143': {
    title: 'Binary pulsar',
    question: 'Do two stars in orbit lose energy as general relativity says?',
    subfield: 'own:stars',
  },
  '1995-147': {
    title: 'Tau lepton',
    question: 'Is there a third, heavier relative of the electron?',
    subfield: '3106',
  },
  '1995-148': {
    title: 'Detection of the neutrino',
    question: 'Does the neutrino exist, and can it be caught?',
    subfield: '3106',
  },
  '1996-149': {
    title: 'Superfluidity in helium-3',
    question: 'Can helium-3 flow without friction, as helium-4 does?',
    subfield: '3104',
  },
  '1998-155': {
    title: 'Fractional quantum Hall effect',
    question: 'Can electrons together act like particles with a fraction of their charge?',
    subfield: '3104',
  },
  '1999-158': {
    title: 'Quantum structure of electroweak interactions',
    question: 'Can the electroweak theory give exact predictions that make sense?',
    subfield: '3106',
  },
  '2001-738': {
    title: 'Bose–Einstein condensation in dilute gases',
    question: 'Can a gas of atoms fall into one shared quantum state?',
    subfield: '3107',
  },
  '2002-753': {
    title: 'Neutrinos from space',
    question: 'Can neutrinos from the Sun and from exploding stars be caught?',
    subfield: 'own:space-signals',
  },
  '2002-755': {
    title: 'Cosmic X-ray sources',
    question: 'Are there sources of X-rays in the sky beyond the Sun?',
    subfield: 'own:space-signals',
  },
  '2003-766': {
    title: 'Theory of superconductors and superfluids',
    question:
      'How do some superconductors survive strong magnetic fields, and how does helium-3 become superfluid?',
    subfield: '3104',
  },
  '2004-776': {
    title: 'Asymptotic freedom',
    question: 'Why do quarks act as if free when they are close together, and yet never escape?',
    subfield: '3106',
  },
  '2006-804': {
    title: 'Form and ripples of the microwave background',
    question: 'Does the cosmic microwave background look as the Big Bang theory says?',
    subfield: 'own:cosmology',
  },
  '2007-814': {
    title: 'Giant magnetoresistance',
    question: 'Can a weak magnetic field strongly change the resistance of a thin stack of metals?',
    subfield: '3104',
  },
  '2008-826': {
    title: 'Spontaneous broken symmetry',
    question: 'Can symmetric laws of nature give a world that is not symmetric?',
    subfield: '3106',
  },
  '2008-827': {
    title: 'Origin of broken symmetry and three quark families',
    question: 'Why do matter and antimatter behave differently in the decay of some particles?',
    subfield: '3106',
  },
  '2010-849': {
    title: 'Graphene',
    question: 'Can a sheet of carbon one atom thick exist, and how does it behave?',
    subfield: '3104',
  },
  '2011-864': {
    title: 'Accelerating expansion of the universe',
    question: 'Is the expansion of the universe slowing down or speeding up?',
    subfield: 'own:cosmology',
  },
  '2013-887': {
    title: 'Origin of the mass of particles',
    question: 'How do elementary particles get their mass?',
    subfield: '3106',
  },
  '2015-919': {
    title: 'Neutrino oscillations',
    question: 'Do neutrinos have mass, and do they change from one kind to another?',
    subfield: '3106',
  },
  '2016-928': {
    title: 'Topological phases of matter',
    question: 'Can matter change phase in ways that depend on topology and not on local order?',
    subfield: '3104',
  },
  '2017-941': {
    title: 'Observation of gravitational waves',
    question: 'Do gravitational waves exist, and can they be measured on Earth?',
    subfield: 'own:gravitational-waves',
  },
  '2019-973': {
    title: 'Theory of physical cosmology',
    question: 'How did the universe grow from the Big Bang to what we see today?',
    subfield: 'own:cosmology',
  },
  '2019-974': {
    title: 'Planet around a Sun-like star',
    question: 'Do other stars like the Sun have planets?',
    subfield: 'own:exoplanets',
  },
  '2020-988': {
    title: 'Black holes follow from general relativity',
    question: 'Does general relativity say that black holes must form?',
    subfield: 'own:galaxies',
  },
  '2020-989': {
    title: 'Object at the center of our galaxy',
    question: 'What is the heavy, dark object at the center of the Milky Way?',
    subfield: 'own:galaxies',
  },
  '2021-999': {
    title: 'Physical model of the climate',
    question: 'Does more carbon dioxide in the air warm the Earth, and by how much?',
    subfield: 'own:general-physics',
  },
  '2021-1001': {
    title: 'Disorder and fluctuations',
    question: 'Is there order behind complex systems that look random, from atoms to planets?',
    subfield: '3109',
  },
  '2022-1012': {
    title: 'Violation of Bell inequalities',
    question: 'Can hidden properties of particles explain quantum entanglement?',
    subfield: 'own:general-physics',
  },
  '2025-1050': {
    title: 'Quantum tunneling in an electric circuit',
    question: 'Can a circuit large enough to hold in the hand show quantum tunneling?',
    subfield: '3104',
  },
  '2026-1064': {
    title: 'High-energy neutrinos from space',
    question: 'Do neutrinos of very high energy reach us from far outside the solar system?',
    subfield: 'own:space-signals',
  },
};
