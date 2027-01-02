import type { Field } from './records.ts';
import { slugify, titleCase } from './text.ts';
import type { Tier } from './vocab/index.ts';

/**
 * Every field and subfield of OpenAlex (https://api.openalex.org/subfields, CC0,
 * read 2026-12-24), so that no source needs a subject list of its own. IDs are in
 * addresses of pages: add to this table, and do not rename. See SPEC 4.11.
 */
const FIELDS: Readonly<
  Record<
    string,
    { id: string; name: string; tier: Tier; subfields: Readonly<Record<string, string>> }
  >
> = {
  '11': {
    id: 'agriculture-and-biology',
    name: 'Agriculture and veterinary science',
    tier: 'empirical',
    subfields: {
      '1100': 'General Agricultural and Biological Sciences',
      '1102': 'Agronomy and Crop Science',
      '1103': 'Animal Science and Zoology',
      '1104': 'Aquatic Science',
      '1105': 'Ecology, Evolution, Behavior and Systematics',
      '1106': 'Food Science',
      '1107': 'Forestry',
      '1108': 'Horticulture',
      '1109': 'Insect Science',
      '1110': 'Plant Science',
      '1111': 'Soil Science',
    },
  },
  '12': {
    id: 'arts-and-humanities',
    name: 'Philosophy and religion',
    tier: 'interpretive',
    subfields: {
      '1200': 'General Arts and Humanities',
      '1202': 'History',
      '1203': 'Language and Linguistics',
      '1204': 'Archeology (arts and humanities)',
      '1205': 'Classics',
      '1206': 'Conservation',
      '1207': 'History and Philosophy of Science',
      '1208': 'Literature and Literary Theory',
      '1209': 'Museology',
      '1210': 'Music',
      '1211': 'Philosophy',
      '1212': 'Religious studies',
      '1213': 'Visual Arts and Performing Arts',
    },
  },
  '13': {
    id: 'biology',
    name: 'Genetics and molecular biology',
    tier: 'empirical',
    subfields: {
      '1302': 'Aging',
      '1303': 'Biochemistry',
      '1304': 'Biophysics',
      '1305': 'Biotechnology',
      '1306': 'Cancer Research',
      '1307': 'Cell Biology',
      '1308': 'Clinical Biochemistry',
      '1309': 'Developmental Biology',
      '1310': 'Endocrinology',
      '1311': 'Genetics',
      '1312': 'Molecular Biology',
      '1313': 'Molecular Medicine',
      '1314': 'Physiology',
      '1315': 'Structural Biology',
    },
  },
  '14': {
    id: 'business',
    name: 'Business and management',
    tier: 'empirical',
    subfields: {
      '1402': 'Accounting',
      '1403': 'Business and International Management',
      '1404': 'Management Information Systems',
      '1405': 'Management of Technology and Innovation',
      '1406': 'Marketing',
      '1407': 'Organizational Behavior and Human Resource Management',
      '1408': 'Strategy and Management',
      '1409': 'Tourism, Leisure and Hospitality Management',
      '1410': 'Industrial relations',
    },
  },
  '15': {
    id: 'chemical-engineering',
    name: 'Chemical engineering',
    tier: 'empirical',
    subfields: {
      '1502': 'Bioengineering',
      '1503': 'Catalysis',
      '1504': 'Chemical Health and Safety',
      '1506': 'Filtration and Separation',
      '1507': 'Fluid Flow and Transfer Processes',
      '1508': 'Process Chemistry and Technology',
    },
  },
  '16': {
    id: 'chemistry',
    name: 'Chemistry',
    tier: 'empirical',
    subfields: {
      '1602': 'Analytical Chemistry',
      '1603': 'Electrochemistry',
      '1604': 'Inorganic Chemistry',
      '1605': 'Organic Chemistry',
      '1606': 'Physical and Theoretical Chemistry',
      '1607': 'Spectroscopy',
    },
  },
  '17': {
    id: 'computer-science',
    name: 'Computer science',
    tier: 'empirical',
    subfields: {
      '1702': 'Artificial Intelligence',
      '1703': 'Computational Theory and Mathematics',
      '1704': 'Computer Graphics and Computer-Aided Design',
      '1705': 'Computer Networks and Communications',
      '1706': 'Computer Science Applications',
      '1707': 'Computer Vision and Pattern Recognition',
      '1708': 'Hardware and Architecture',
      '1709': 'Human-Computer Interaction',
      '1710': 'Information Systems',
      '1711': 'Signal Processing',
      '1712': 'Software',
    },
  },
  '18': {
    id: 'decision-sciences',
    name: 'Decision science and operations research',
    tier: 'empirical',
    subfields: {
      '1800': 'General Decision Sciences',
      '1802': 'Information Systems and Management',
      '1803': 'Management Science and Operations Research',
      '1804': 'Statistics, Probability and Uncertainty',
    },
  },
  '19': {
    id: 'earth-science',
    name: 'Earth and planetary science',
    tier: 'empirical',
    subfields: {
      '1902': 'Atmospheric Science',
      '1904': 'Earth-Surface Processes',
      '1906': 'Geochemistry and Petrology',
      '1907': 'Geology',
      '1908': 'Geophysics',
      '1910': 'Oceanography',
      '1911': 'Paleontology',
      '1912': 'Space and Planetary Science',
    },
  },
  '20': {
    id: 'economics',
    name: 'Economics and finance',
    tier: 'empirical',
    subfields: {
      '2000': 'General Economics, Econometrics and Finance',
      '2002': 'Economics and Econometrics',
      '2003': 'Finance',
    },
  },
  '21': {
    id: 'energy',
    name: 'Energy',
    tier: 'empirical',
    subfields: {
      '2100': 'General Energy',
      '2102': 'Energy Engineering and Power Technology',
      '2103': 'Fuel Technology',
      '2104': 'Nuclear Energy and Engineering',
      '2105': 'Renewable Energy, Sustainability and the Environment',
    },
  },
  '22': {
    id: 'engineering',
    name: 'Engineering',
    tier: 'empirical',
    subfields: {
      '2200': 'General Engineering',
      '2202': 'Aerospace Engineering',
      '2203': 'Automotive Engineering',
      '2204': 'Biomedical Engineering',
      '2205': 'Civil and Structural Engineering',
      '2206': 'Computational Mechanics',
      '2207': 'Control and Systems Engineering',
      '2208': 'Electrical and Electronic Engineering',
      '2209': 'Industrial and Manufacturing Engineering',
      '2210': 'Mechanical Engineering',
      '2211': 'Mechanics of Materials',
      '2212': 'Ocean Engineering',
      '2213': 'Safety, Risk, Reliability and Quality',
      '2214': 'Media Technology',
      '2215': 'Building and Construction',
      '2216': 'Architecture',
    },
  },
  '23': {
    id: 'environment',
    name: 'Environmental science',
    tier: 'empirical',
    subfields: {
      '2302': 'Ecological Modeling',
      '2303': 'Ecology',
      '2304': 'Environmental Chemistry',
      '2305': 'Environmental Engineering',
      '2306': 'Global and Planetary Change',
      '2307': 'Health, Toxicology and Mutagenesis',
      '2308': 'Management, Monitoring, Policy and Law',
      '2309': 'Nature and Landscape Conservation',
      '2310': 'Pollution',
      '2311': 'Waste Management and Disposal',
      '2312': 'Water Science and Technology',
    },
  },
  '24': {
    id: 'immunology-and-microbiology',
    name: 'Immunology and microbiology',
    tier: 'empirical',
    subfields: {
      '2402': 'Applied Microbiology and Biotechnology',
      '2403': 'Immunology',
      '2404': 'Microbiology',
      '2405': 'Parasitology',
      '2406': 'Virology',
    },
  },
  '25': {
    id: 'materials',
    name: 'Materials science',
    tier: 'empirical',
    subfields: {
      '2500': 'General Materials Science',
      '2502': 'Biomaterials',
      '2503': 'Ceramics and Composites',
      '2504': 'Electronic, Optical and Magnetic Materials',
      '2505': 'Materials Chemistry',
      '2506': 'Metals and Alloys',
      '2507': 'Polymers and Plastics',
      '2508': 'Surfaces, Coatings and Films',
    },
  },
  '26': {
    id: 'mathematics',
    name: 'Mathematics',
    tier: 'formal',
    subfields: {
      '2602': 'Algebra and Number Theory',
      '2604': 'Applied Mathematics',
      '2605': 'Computational Mathematics',
      '2607': 'Discrete Mathematics and Combinatorics',
      '2608': 'Geometry and Topology',
      '2610': 'Mathematical Physics',
      '2611': 'Modeling and Simulation',
      '2612': 'Numerical Analysis',
      '2613': 'Statistics and Probability',
      '2614': 'Theoretical Computer Science',
    },
  },
  '27': {
    id: 'medicine',
    name: 'Medicine',
    tier: 'empirical',
    subfields: {
      '2702': 'Anatomy',
      '2703': 'Anesthesiology and Pain Medicine',
      '2704': 'Biochemistry (medical)',
      '2705': 'Cardiology and Cardiovascular Medicine',
      '2706': 'Critical Care and Intensive Care Medicine',
      '2707': 'Complementary and alternative medicine',
      '2708': 'Dermatology',
      '2711': 'Emergency Medicine',
      '2712': 'Endocrinology, Diabetes and Metabolism',
      '2713': 'Epidemiology',
      '2714': 'Family Practice',
      '2715': 'Gastroenterology',
      '2716': 'Genetics (clinical)',
      '2717': 'Geriatrics and Gerontology',
      '2718': 'Health Informatics',
      '2720': 'Hematology',
      '2721': 'Hepatology',
      '2723': 'Immunology and Allergy',
      '2724': 'Internal Medicine',
      '2725': 'Infectious Diseases',
      '2726': 'Microbiology (medical)',
      '2727': 'Nephrology',
      '2728': 'Clinical Neurology',
      '2729': 'Obstetrics and Gynecology',
      '2730': 'Oncology',
      '2731': 'Ophthalmology',
      '2732': 'Orthopedics and Sports Medicine',
      '2733': 'Otorhinolaryngology',
      '2734': 'Pathology and Forensic Medicine',
      '2735': 'Pediatrics, Perinatology and Child Health',
      '2736': 'Pharmacology (medical)',
      '2737': 'Physiology (medical)',
      '2738': 'Psychiatry and Mental health',
      '2739': 'Public Health, Environmental and Occupational Health',
      '2740': 'Pulmonary and Respiratory Medicine',
      '2741': 'Radiology, Nuclear Medicine and Imaging',
      '2742': 'Rehabilitation',
      '2743': 'Reproductive Medicine',
      '2745': 'Rheumatology',
      '2746': 'Surgery',
      '2747': 'Transplantation',
      '2748': 'Urology',
    },
  },
  '28': {
    id: 'neuroscience',
    name: 'Neuroscience',
    tier: 'empirical',
    subfields: {
      '2802': 'Behavioral Neuroscience',
      '2803': 'Biological Psychiatry',
      '2804': 'Cellular and Molecular Neuroscience',
      '2805': 'Cognitive Neuroscience',
      '2806': 'Developmental Neuroscience',
      '2807': 'Endocrine and Autonomic Systems',
      '2808': 'Neurology',
      '2809': 'Sensory Systems',
    },
  },
  '29': {
    id: 'nursing',
    name: 'Nursing',
    tier: 'empirical',
    subfields: {
      '2910': 'Issues, ethics and legal aspects',
      '2911': 'Leadership and Management',
      '2916': 'Nutrition and Dietetics',
      '2922': 'Research and Theory',
    },
  },
  '30': {
    id: 'pharmacology',
    name: 'Pharmacology and toxicology',
    tier: 'empirical',
    subfields: {
      '3002': 'Drug Discovery',
      '3003': 'Pharmaceutical Science',
      '3004': 'Pharmacology',
      '3005': 'Toxicology',
    },
  },
  '31': {
    id: 'physics',
    name: 'Physics',
    tier: 'empirical',
    subfields: {
      '3102': 'Acoustics and Ultrasonics',
      '3103': 'Astronomy and Astrophysics',
      '3104': 'Condensed Matter Physics',
      '3105': 'Instrumentation',
      '3106': 'Nuclear and High Energy Physics',
      '3107': 'Atomic and Molecular Physics, and Optics',
      '3108': 'Radiation',
      '3109': 'Statistical and Nonlinear Physics',
    },
  },
  '32': {
    id: 'psychology',
    name: 'Psychology',
    tier: 'empirical',
    subfields: {
      '3200': 'General Psychology',
      '3202': 'Applied Psychology',
      '3203': 'Clinical Psychology',
      '3204': 'Developmental and Educational Psychology',
      '3205': 'Experimental and Cognitive Psychology',
      '3206': 'Neuropsychology and Physiological Psychology',
      '3207': 'Social Psychology',
    },
  },
  '33': {
    id: 'social-sciences',
    name: 'Social sciences',
    tier: 'empirical',
    subfields: {
      '3300': 'General Social Sciences',
      '3302': 'Archeology',
      '3303': 'Development',
      '3304': 'Education',
      '3305': 'Geography, Planning and Development',
      '3306': 'Health',
      '3307': 'Human Factors and Ergonomics',
      '3308': 'Law',
      '3309': 'Library and Information Sciences',
      '3310': 'Linguistics and Language',
      '3311': 'Safety Research',
      '3312': 'Sociology and Political Science',
      '3313': 'Transportation',
      '3314': 'Anthropology',
      '3315': 'Communication',
      '3316': 'Cultural Studies',
      '3317': 'Demography',
      '3318': 'Gender Studies',
      '3319': 'Life-span and Life-course Studies',
      '3320': 'Political Science and International Relations',
      '3321': 'Public Administration',
      '3322': 'Urban Studies',
    },
  },
  '34': {
    id: 'veterinary-medicine',
    name: 'Veterinary medicine',
    tier: 'empirical',
    subfields: {
      '3402': 'Equine',
      '3404': 'Small Animals',
    },
  },
  '35': {
    id: 'dentistry',
    name: 'Dentistry',
    tier: 'empirical',
    subfields: {
      '3500': 'General Dentistry',
      '3504': 'Oral Surgery',
      '3505': 'Orthodontics',
      '3506': 'Periodontics',
    },
  },
  '36': {
    id: 'health-professions',
    name: 'Health professions',
    tier: 'empirical',
    subfields: {
      '3600': 'General Health Professions',
      '3603': 'Complementary and Manual Therapy',
      '3604': 'Emergency Medical Services',
      '3605': 'Health Information Management',
      '3607': 'Medical Laboratory Technology',
      '3608': 'Medical Terminology',
      '3609': 'Occupational Therapy',
      '3611': 'Pharmacy',
      '3612': 'Physical Therapy, Sports Therapy and Rehabilitation',
      '3614': 'Radiological and Ultrasound Technology',
      '3616': 'Speech and Hearing',
    },
  },
};

/** Subjects that OpenAlex does not have, by their ID. Add one only when nothing above fits. */
const OWN_FIELDS: Readonly<Record<string, { name: string; tier: Tier; openalex_id?: string }>> = {
  'artificial-intelligence': {
    name: 'Artificial intelligence',
    tier: 'empirical',
    openalex_id: 'subfields/1702',
  },
  aerospace: {
    name: 'Aerospace and space technology',
    tier: 'empirical',
    openalex_id: 'subfields/2202',
  },
  'aging-and-longevity': {
    name: 'Aging and longevity',
    tier: 'empirical',
    openalex_id: 'subfields/1302',
  },
  'ancient-life': {
    name: 'Fossils and ancient life',
    tier: 'empirical',
    openalex_id: 'subfields/1911',
  },
  // OpenAlex has archaeology twice, under the humanities and under the social sciences.
  archaeology: { name: 'Archaeology and anthropology', tier: 'interpretive' },
  'art-history': {
    name: 'Art history and provenance',
    tier: 'interpretive',
    openalex_id: 'subfields/1213',
  },
  astronomy: { name: 'Astronomy', tier: 'empirical', openalex_id: 'subfields/3103' },
  // The rules for medicine hold for all of it, as they do for genetics, which it was a part of.
  'biochemistry-and-biophysics': {
    name: 'Biochemistry and biophysics',
    tier: 'empirical',
    openalex_id: 'subfields/1303',
  },
  'biomedical-engineering': {
    name: 'Biomedical engineering',
    tier: 'empirical',
    openalex_id: 'subfields/2204',
  },
  cancer: { name: 'Cancer', tier: 'empirical', openalex_id: 'subfields/2730' },
  'cell-biology': { name: 'Cell and developmental biology', tier: 'empirical' },
  'civil-engineering': { name: 'Civil engineering and buildings', tier: 'empirical' },
  climate: { name: 'Climate science', tier: 'empirical', openalex_id: 'subfields/2306' },
  'condensed-matter-and-optics': { name: 'Condensed matter and optics', tier: 'empirical' },
  conflict: { name: 'International relations and conflict', tier: 'empirical' },
  conservation: { name: 'Conservation and biodiversity', tier: 'empirical' },
  criminology: { name: 'Crime and forensic science', tier: 'empirical' },
  cryptography: { name: 'Cryptography', tier: 'security' },
  cybersecurity: { name: 'Cybersecurity', tier: 'empirical' },
  decipherment: { name: 'Decipherment', tier: 'interpretive' },
  'demography-and-migration': { name: 'Demography and migration', tier: 'empirical' },
  ecology: { name: 'Ecology and evolution', tier: 'empirical' },
  education: { name: 'Education', tier: 'empirical', openalex_id: 'subfields/3304' },
  'electrical-engineering': { name: 'Electrical engineering and power', tier: 'empirical' },
  film: { name: 'Film', tier: 'interpretive' },
  'fluids-and-acoustics': { name: 'Fluids and acoustics', tier: 'empirical' },
  'genetic-conditions': {
    name: 'Genetic conditions',
    tier: 'empirical',
    openalex_id: 'subfields/2716',
  },
  'historical-events': { name: 'Historical mysteries and events', tier: 'interpretive' },
  history: { name: 'History', tier: 'interpretive', openalex_id: 'subfields/1202' },
  hydrology: { name: 'Water science', tier: 'empirical', openalex_id: 'subfields/2312' },
  'human-computer-interaction': {
    name: 'Human-computer interaction',
    tier: 'empirical',
    openalex_id: 'subfields/1709',
  },
  'infectious-diseases': {
    name: 'Infectious diseases',
    tier: 'empirical',
    openalex_id: 'subfields/2725',
  },
  labor: { name: 'Jobs and labor', tier: 'empirical' },
  'law-and-politics': { name: 'Law and politics', tier: 'empirical' },
  'life-beyond-earth': { name: 'Astrobiology', tier: 'empirical' },
  // OpenAlex has it twice, under the humanities and under the social sciences.
  linguistics: { name: 'Linguistics', tier: 'empirical', openalex_id: 'subfields/1203' },
  literature: { name: 'Literature', tier: 'interpretive', openalex_id: 'subfields/1208' },
  'mechanical-and-manufacturing': {
    name: 'Mechanical and manufacturing engineering',
    tier: 'empirical',
  },
  'media-and-communication': { name: 'Media and communication', tier: 'empirical' },
  'mental-health': { name: 'Mental health', tier: 'empirical', openalex_id: 'subfields/2738' },
  metascience: { name: 'Metascience', tier: 'empirical' },
  music: { name: 'Music', tier: 'interpretive', openalex_id: 'subfields/1210' },
  'natural-hazards': { name: 'Natural hazards', tier: 'empirical' },
  oceanography: { name: 'Oceanography', tier: 'empirical', openalex_id: 'subfields/1910' },
  'particle-physics': {
    name: 'Particle and nuclear physics',
    tier: 'empirical',
    openalex_id: 'subfields/3106',
  },
  'plant-science': { name: 'Plant science', tier: 'empirical', openalex_id: 'subfields/1110' },
  'public-health': { name: 'Public health and nutrition', tier: 'empirical' },
  // All its problems are in mathematics too, under class 81P.
  'quantum-information': { name: 'Quantum information', tier: 'formal' },
  robotics: { name: 'Robotics', tier: 'empirical' },
  'semiconductors-and-nanotechnology': {
    name: 'Semiconductors and nanotechnology',
    tier: 'empirical',
  },
  sociology: {
    name: 'Sociology and inequality',
    tier: 'empirical',
    openalex_id: 'subfields/3312',
  },
  'soil-and-forestry': { name: 'Soil and forestry', tier: 'empirical' },
  software: { name: 'Software engineering and verification', tier: 'empirical' },
  statistics: { name: 'Statistics and probability', tier: 'formal' },
  transportation: {
    name: 'Transportation and mobility',
    tier: 'empirical',
    openalex_id: 'subfields/3313',
  },
  'urban-planning': { name: 'Urban planning and geography', tier: 'empirical' },
  'verified-software': { name: 'Verified software', tier: 'formal' },
  weather: { name: 'Weather and atmosphere', tier: 'empirical' },
  // Its lists of families also hold algae and other life that is no animal.
  zoology: { name: 'Animals and marine life', tier: 'empirical' },
};

/** Subfields of OpenAlex that are a field of our own here, or a part of one. */
const OWN_ID_OF_SUBFIELD: Readonly<Record<string, string>> = {
  '1103': 'animals',
  '1105': 'evolution',
  '1107': 'forestry',
  '1109': 'insects',
  '1110': 'plant-science',
  '1111': 'soil-science',
  '1202': 'history',
  '1203': 'language-use',
  '1204': 'archaeology',
  '1206': 'heritage',
  '1208': 'literature',
  '1209': 'museums',
  '1210': 'music',
  '1213': 'works-of-art',
  '1302': 'aging',
  '1303': 'biochemistry',
  '1304': 'biophysics',
  '1306': 'cancer-research',
  '1307': 'cells',
  '1309': 'development-of-life',
  '1410': 'industrial-relations',
  '1502': 'bioengineering',
  '1507': 'fluid-flow',
  '1702': 'artificial-intelligence',
  '1707': 'computer-vision',
  '1709': 'human-computer-interaction',
  '1712': 'software-engineering',
  '1800': 'decisions',
  '1804': 'statistical-methods',
  '1902': 'atmosphere',
  '1910': 'oceanography',
  '1911': 'ancient-life',
  '1912': 'solar-system',
  '2102': 'power',
  '2202': 'aerospace',
  '2203': 'vehicles',
  '2204': 'medical-engineering',
  '2205': 'structures',
  '2208': 'electronics',
  '2209': 'manufacturing',
  '2210': 'mechanical-engineering',
  '2213': 'safety-and-reliability',
  '2215': 'buildings',
  '2216': 'architecture',
  '2302': 'ecosystems',
  '2303': 'ecosystems',
  '2306': 'climate',
  '2307': 'chemical-hazards',
  '2309': 'nature-conservation',
  '2312': 'water-use',
  '2502': 'biomaterials',
  '2713': 'epidemiology',
  '2716': 'genetic-conditions',
  '2717': 'geriatrics',
  '2725': 'infectious-diseases',
  '2730': 'oncology',
  '2736': 'drugs',
  '2738': 'psychiatry',
  '2739': 'population-health',
  '2916': 'nutrition',
  '3002': 'drugs',
  '3003': 'drugs',
  '3004': 'drugs',
  '3005': 'toxicology',
  '3102': 'acoustics',
  '3103': 'astronomy',
  '3104': 'condensed-matter',
  '3106': 'particle-physics',
  '3107': 'optics',
  '3203': 'clinical-psychology',
  '3302': 'anthropology',
  '3304': 'education',
  '3305': 'geography',
  '3306': 'social-care',
  '3308': 'law',
  '3310': 'language-use',
  '3312': 'society',
  '3313': 'travel',
  '3314': 'anthropology',
  '3315': 'communication',
  '3317': 'demography',
  '3318': 'gender-studies',
  '3320': 'politics',
  '3321': 'public-policy',
  '3322': 'cities',
};

/**
 * Fields of OpenAlex that do not stand alone here, by number, and the part of a larger field
 * that holds them, because they are too small. A subfield named above goes there instead.
 */
const FOLDED_FIELDS: Readonly<Record<string, string>> = {
  '29': 'nursing',
  '34': 'veterinary-medicine',
  '35': 'dentistry',
  '36': 'health-professions',
};

/**
 * Parts that OpenAlex lacks or files elsewhere, by their ID, with the number of the field, or
 * the ID of one of our own, and the tier where it is not that of the field. The rules for
 * medicine go by `openalex_id`, so a part about health needs one.
 */
const OWN_PARTS: Readonly<
  Record<string, { name: string; field: string; tier?: Tier; openalex_id?: string }>
> = {
  theory: { name: 'Theory of computing', field: '17', tier: 'formal' },
  // These hold what a program computed. In the rest of the field, answers come from studies.
  games: { name: 'Games', field: '17', tier: 'computational' },
  security: { name: 'Security and privacy', field: 'cybersecurity', tier: 'computational' },
  // The same subject where answers come from studies, since a page keeps one tier.
  'cyber-threats': { name: 'Attacks, privacy and their users', field: 'cybersecurity' },
  systems: { name: 'Computer systems', field: '17', tier: 'computational' },
  'software-verification': { name: 'Software verification', field: 'software', tier: 'formal' },
  'computational-science': {
    name: 'Simulation and computational science',
    field: '17',
  },
  'automated-reasoning': { name: 'Automated reasoning', field: '17', tier: 'formal' },
  databases: { name: 'Databases and search', field: '17' },
  'software-engineering': {
    name: 'Software engineering',
    field: 'software',
    openalex_id: 'subfields/1712',
  },
  // Questions that a proof or an exact computation can settle, where most of the field measures.
  'mathematical-physics': { name: 'Mathematical physics', field: '31', tier: 'formal' },
  'mathematical-chemistry': { name: 'Mathematical chemistry', field: '16', tier: 'formal' },
  'mathematical-neuroscience': { name: 'Mathematical neuroscience', field: '28', tier: 'formal' },
  'mathematical-biology': { name: 'Mathematical biology', field: 'ecology', tier: 'formal' },
  'general-physics': { name: 'General physics', field: '31' },
  'gene-regulation': { name: 'Gene regulation', field: '13' },
  'biological-design': {
    name: 'Genome and protein design',
    field: 'biochemistry-and-biophysics',
  },
  biochemistry: {
    name: 'Biochemistry',
    field: 'biochemistry-and-biophysics',
    openalex_id: 'subfields/1303',
  },
  biophysics: {
    name: 'Biophysics',
    field: 'biochemistry-and-biophysics',
    openalex_id: 'subfields/1304',
  },
  aging: { name: 'Aging', field: 'aging-and-longevity', openalex_id: 'subfields/1302' },
  geriatrics: { name: 'Geriatrics', field: 'aging-and-longevity', openalex_id: 'subfields/2717' },
  'soil-science': {
    name: 'Soil science',
    field: 'soil-and-forestry',
    openalex_id: 'subfields/1111',
  },
  forestry: { name: 'Forestry', field: 'soil-and-forestry', openalex_id: 'subfields/1107' },
  communication: {
    name: 'Communication',
    field: 'media-and-communication',
    openalex_id: 'subfields/3315',
  },
  'medical-engineering': {
    name: 'Medical devices and engineering',
    field: 'biomedical-engineering',
    openalex_id: 'subfields/2204',
  },
  biomaterials: {
    name: 'Biomaterials',
    field: 'biomedical-engineering',
    openalex_id: 'subfields/2502',
  },
  bioengineering: {
    name: 'Bioengineering',
    field: 'biomedical-engineering',
    openalex_id: 'subfields/1502',
  },
  demography: {
    name: 'Demography',
    field: 'demography-and-migration',
    openalex_id: 'subfields/3317',
  },
  acoustics: { name: 'Acoustics', field: 'fluids-and-acoustics', openalex_id: 'subfields/3102' },
  'fluid-flow': {
    name: 'Flow and heat transfer',
    field: 'fluids-and-acoustics',
    openalex_id: 'subfields/1507',
  },
  oncology: { name: 'Oncology', field: 'cancer', openalex_id: 'subfields/2730' },
  'cancer-research': {
    name: 'Cancer research',
    field: 'cancer',
    openalex_id: 'subfields/1306',
  },
  'condensed-matter': {
    name: 'Condensed matter',
    field: 'condensed-matter-and-optics',
    openalex_id: 'subfields/3104',
  },
  optics: {
    name: 'Atoms, molecules and light',
    field: 'condensed-matter-and-optics',
    openalex_id: 'subfields/3107',
  },
  'mechanical-engineering': {
    name: 'Mechanical engineering',
    field: 'mechanical-and-manufacturing',
    openalex_id: 'subfields/2210',
  },
  manufacturing: {
    name: 'Industry and manufacturing',
    field: 'mechanical-and-manufacturing',
    openalex_id: 'subfields/2209',
  },
  'safety-and-reliability': {
    name: 'Safety and reliability',
    field: 'mechanical-and-manufacturing',
    openalex_id: 'subfields/2213',
  },
  geography: { name: 'Geography', field: 'urban-planning', openalex_id: 'subfields/3305' },
  cities: { name: 'Cities and planning', field: 'urban-planning', openalex_id: 'subfields/3322' },
  'solar-system': { name: 'Solar System', field: 'astronomy' },
  stars: { name: 'The Sun and other stars', field: 'astronomy' },
  exoplanets: { name: 'Planets of other stars', field: 'astronomy' },
  galaxies: { name: 'Galaxies and black holes', field: 'astronomy' },
  cosmology: { name: 'Cosmology', field: 'astronomy' },
  'gravitational-waves': { name: 'Gravitational waves', field: 'astronomy' },
  'space-signals': { name: 'Signals from space', field: 'astronomy' },
  authorship: { name: 'Authorship', field: 'history' },
  'coded-documents': { name: 'Coded documents', field: 'decipherment' },
  'doubtful-finds': { name: 'Doubtful finds', field: 'history' },
  'lost-things': { name: 'Lost ships and treasures', field: 'history' },
  // Maps and voyages test whether a land is there, where the rest of the field argues from texts.
  'phantom-islands': {
    name: 'Phantom islands and lands',
    field: 'history',
    tier: 'empirical',
  },
  grammar: { name: 'Grammar', field: 'linguistics' },
  'language-use': {
    name: 'Words and language use',
    field: 'linguistics',
    openalex_id: 'subfields/1203',
  },
  'language-families': { name: 'Language families', field: 'linguistics' },
  'writing-systems': { name: 'Writing systems', field: 'decipherment' },
  'road-safety': { name: 'Road safety', field: 'transportation' },
  travel: {
    name: 'Rail, shipping and city travel',
    field: 'transportation',
    openalex_id: 'subfields/3313',
  },
  vehicles: { name: 'Vehicles', field: 'transportation', openalex_id: 'subfields/2203' },
  decisions: { name: 'Judgment and decisions', field: '18', openalex_id: 'subfields/1800' },
  optimization: { name: 'Optimization and scheduling', field: '18', tier: 'formal' },
  forecasting: { name: 'Forecasting and risk', field: '18' },
  'peer-review': { name: 'Peer review and publishing', field: 'metascience' },
  'trials-and-surveys': { name: 'Running trials and surveys', field: 'metascience' },
  reproducibility: { name: 'Evidence and reproducibility', field: 'metascience' },
  semiconductors: {
    name: 'Semiconductors and photonics',
    field: 'semiconductors-and-nanotechnology',
  },
  nanotechnology: { name: 'Nanotechnology', field: 'semiconductors-and-nanotechnology' },
  'energy-storage': { name: 'Energy storage', field: 'electrical-engineering' },
  electronics: {
    name: 'Electronics and circuits',
    field: 'electrical-engineering',
    openalex_id: 'subfields/2208',
  },
  power: {
    name: 'Power and grids',
    field: 'electrical-engineering',
    openalex_id: 'subfields/2102',
  },
  structures: {
    name: 'Civil and structural engineering',
    field: 'civil-engineering',
    openalex_id: 'subfields/2205',
  },
  buildings: {
    name: 'Buildings and construction',
    field: 'civil-engineering',
    openalex_id: 'subfields/2215',
  },
  architecture: {
    name: 'Architecture',
    field: 'civil-engineering',
    openalex_id: 'subfields/2216',
  },
  plasma: { name: 'Plasma and fusion', field: '31' },
  measurement: { name: 'Measurement standards', field: '31' },
  fluids: { name: 'Fluids and turbulence', field: 'fluids-and-acoustics' },
  'soft-matter': { name: 'Soft matter and glasses', field: '31' },
  'ai-abilities': { name: 'Abilities and scaling', field: 'artificial-intelligence' },
  'ai-inner-workings': { name: 'How models work inside', field: 'artificial-intelligence' },
  'ai-safety': { name: 'Safety and alignment', field: 'artificial-intelligence' },
  'ai-tests': {
    name: 'Tests and scores',
    field: 'artificial-intelligence',
    tier: 'computational',
  },
  'ai-in-society': { name: 'AI in society', field: 'artificial-intelligence' },
  'machine-learning': { name: 'Machine learning', field: 'artificial-intelligence' },
  'ai-language': { name: 'Language and speech', field: 'artificial-intelligence' },
  'computer-vision': {
    name: 'Computer vision',
    field: 'artificial-intelligence',
    openalex_id: 'subfields/1707',
  },
  probability: { name: 'Probability', field: 'statistics' },
  'statistical-theory': { name: 'Statistical theory', field: 'statistics' },
  'statistical-methods': {
    name: 'Statistical methods',
    field: 'statistics',
    tier: 'empirical',
    openalex_id: 'subfields/1804',
  },
  warming: { name: 'Warming and its causes', field: 'climate' },
  'climate-effects': { name: 'Risks and effects', field: 'climate' },
  'ice-and-sea-level': { name: 'Ice and sea level', field: 'climate' },
  'climate-action': { name: 'Carbon storage and climate action', field: 'climate' },
  atmosphere: {
    name: 'Forecasts and the atmosphere',
    field: 'weather',
    openalex_id: 'subfields/1902',
  },
  'extreme-weather': { name: 'Extreme weather and its causes', field: 'weather' },
  species: { name: 'Mammal species', field: 'zoology' },
  birds: { name: 'Birds', field: 'zoology' },
  insects: { name: 'Insects', field: 'zoology', openalex_id: 'subfields/1109' },
  fisheries: { name: 'Fish stocks', field: 'zoology' },
  'marine-life': { name: 'Marine life', field: 'zoology' },
  evolution: { name: 'Evolution and behavior', field: 'ecology', openalex_id: 'subfields/1105' },
  ecosystems: { name: 'Ecosystems', field: 'ecology', openalex_id: 'subfields/2303' },
  earthquakes: { name: 'Earthquakes and faults', field: 'natural-hazards' },
  volcanoes: { name: 'Volcanoes', field: 'natural-hazards' },
  floods: { name: 'Floods', field: 'natural-hazards' },
  landslides: { name: 'Landslides', field: 'natural-hazards' },
  'disaster-prevention': { name: 'Disaster prevention', field: 'natural-hazards' },
  groundwater: { name: 'Groundwater', field: 'hydrology' },
  'water-use': {
    name: 'Water quality and use',
    field: 'hydrology',
    openalex_id: 'subfields/2312',
  },
  rivers: { name: 'Rivers and lakes', field: 'hydrology' },
  droughts: { name: 'Droughts', field: 'hydrology' },
  minerals: { name: 'Minerals', field: '19' },
  meteorites: { name: 'Meteorites', field: '19' },
  tsunamis: { name: 'Tsunamis', field: 'natural-hazards' },
  'impact-craters': { name: 'Impact craters', field: '19' },
  'lost-species': { name: 'Lost and rediscovered species', field: 'conservation' },
  'nature-conservation': {
    name: 'Nature conservation',
    field: 'conservation',
    openalex_id: 'subfields/2309',
  },
  animals: { name: 'Animal life and behavior', field: 'zoology', openalex_id: 'subfields/1103' },
  'veterinary-medicine': {
    name: 'Veterinary medicine',
    field: '11',
    openalex_id: 'fields/34',
  },
  drugs: { name: 'Medicines', field: '30', openalex_id: 'subfields/3004' },
  toxicology: { name: 'Toxicology', field: '30', openalex_id: 'subfields/3005' },
  // Papers that OpenAlex files under cognitive neuroscience. Most of them look at no brain.
  'memory-and-perception': {
    name: 'Memory, perception and judgment',
    field: '32',
    openalex_id: 'subfields/2805',
  },
  sleep: { name: 'Sleep', field: '27' },
  psychiatry: { name: 'Psychiatry', field: 'mental-health', openalex_id: 'subfields/2738' },
  'clinical-psychology': {
    name: 'Clinical psychology',
    field: 'mental-health',
    openalex_id: 'subfields/3203',
  },
  cells: { name: 'Cells', field: 'cell-biology', openalex_id: 'subfields/1307' },
  'development-of-life': {
    name: 'How bodies develop',
    field: 'cell-biology',
    openalex_id: 'subfields/1309',
  },
  nursing: { name: 'Nursing', field: '27', openalex_id: 'fields/29' },
  dentistry: { name: 'Dentistry', field: '27', openalex_id: 'fields/35' },
  'health-professions': {
    name: 'Therapies and other care',
    field: '27',
    openalex_id: 'fields/36',
  },
  epidemiology: { name: 'Epidemiology', field: 'public-health', openalex_id: 'subfields/2713' },
  'population-health': {
    name: 'Health of the public',
    field: 'public-health',
    openalex_id: 'subfields/2739',
  },
  nutrition: { name: 'Nutrition', field: 'public-health', openalex_id: 'subfields/2916' },
  'chemical-hazards': {
    name: 'Chemical hazards',
    field: '30',
    openalex_id: 'subfields/2307',
  },
  'social-care': {
    name: 'Health and social care',
    field: 'public-health',
    openalex_id: 'subfields/3306',
  },
  law: { name: 'Law and courts', field: 'law-and-politics', openalex_id: 'subfields/3308' },
  politics: { name: 'Politics', field: 'law-and-politics', openalex_id: 'subfields/3320' },
  'public-policy': {
    name: 'Public policy',
    field: 'law-and-politics',
    openalex_id: 'subfields/3321',
  },
  crime: { name: 'Crime and policing', field: 'criminology' },
  'forensic-science': { name: 'Forensic science', field: 'criminology' },
  'early-childhood': { name: 'Early childhood', field: 'education' },
  reading: { name: 'Reading and writing', field: 'education' },
  'math-and-science-teaching': { name: 'Math and science teaching', field: 'education' },
  'teaching-methods': { name: 'Teaching methods', field: 'education' },
  tutoring: { name: 'Tutoring and extra help', field: 'education' },
  'education-technology': { name: 'Technology in teaching', field: 'education' },
  'behavior-and-attendance': { name: 'Behavior and attendance', field: 'education' },
  'special-needs': { name: 'Special needs', field: 'education' },
  'schools-and-teachers': { name: 'Schools and teachers', field: 'education' },
  'college-and-careers': { name: 'College and careers', field: 'education' },
  achievement: { name: 'Achievement at school', field: 'education' },
  jobs: { name: 'Jobs and wages', field: 'labor' },
  'industrial-relations': {
    name: 'Industrial relations',
    field: 'labor',
    openalex_id: 'subfields/1410',
  },
  'behavioral-economics': { name: 'Behavioral economics', field: '20' },
  poverty: { name: 'Poverty and aid', field: '20' },
  families: { name: 'Families and child welfare', field: '33' },
  society: {
    name: 'Society and attitudes',
    field: 'sociology',
    openalex_id: 'subfields/3312',
  },
  'gender-studies': {
    name: 'Gender studies',
    field: 'sociology',
    openalex_id: 'subfields/3318',
  },
  migration: { name: 'Migration', field: 'demography-and-migration' },
  misinformation: { name: 'Media and misinformation', field: 'media-and-communication' },
  housing: { name: 'Housing and homelessness', field: '33' },
  // Studies of visitors and of upkeep test a claim, where the rest of the field argues for one.
  museums: {
    name: 'Museums',
    field: 'art-history',
    tier: 'empirical',
    openalex_id: 'subfields/1209',
  },
  provenance: { name: 'Provenance', field: 'art-history' },
  'works-of-art': {
    name: 'Works of art and their makers',
    field: 'art-history',
    openalex_id: 'subfields/1213',
  },
  heritage: {
    name: 'Heritage conservation',
    field: 'art-history',
    tier: 'empirical',
    openalex_id: 'subfields/1206',
  },
  manuscripts: { name: 'Manuscripts and textual criticism', field: 'history' },
  ethics: { name: 'Ethics', field: '12' },
  periods: { name: 'Periods and dates', field: 'archaeology' },
  'lost-places': { name: 'Lost places', field: 'archaeology' },
  'roman-roads': { name: 'Roman roads', field: 'archaeology' },
  anthropology: {
    name: 'Anthropology',
    field: 'archaeology',
    tier: 'empirical',
    openalex_id: 'subfields/3314',
  },
};

/**
 * Fields whose pages may show, by number, or by ID for our own. A field joins when it
 * has passed the entry gate of SPEC 4.11. Until then resolve holds its pages back and
 * counts them.
 */
export const OPEN_FIELDS: ReadonlySet<string> = new Set([
  '11', // Agriculture and veterinary science
  '12', // Philosophy and religion
  '13', // Genetics and molecular biology
  '14', // Business
  '15', // Chemical engineering
  '16', // Chemistry
  '17', // Computer science
  '18', // Decision science and operations research
  '19', // Earth and planetary science
  '20', // Economics
  '21', // Energy
  '22', // Engineering
  '23', // Environmental science
  '24', // Immunology and microbiology
  '25', // Materials
  '26', // Mathematics
  '27', // Medicine
  '28', // Neuroscience
  '30', // Pharmacology and toxicology
  '31', // Physics
  '32', // Psychology
  '33', // Social sciences
  'aerospace',
  'aging-and-longevity',
  'ancient-life',
  'archaeology',
  'art-history',
  'artificial-intelligence',
  'astronomy',
  'biochemistry-and-biophysics',
  'biomedical-engineering',
  'cancer',
  'cell-biology',
  'civil-engineering',
  'climate',
  'condensed-matter-and-optics',
  'conflict',
  'conservation',
  'criminology',
  'cryptography',
  'cybersecurity',
  'decipherment',
  'demography-and-migration',
  'ecology',
  'education',
  'electrical-engineering',
  'film',
  'fluids-and-acoustics',
  'genetic-conditions',
  'historical-events',
  'history',
  'human-computer-interaction',
  'hydrology',
  'infectious-diseases',
  'labor',
  'law-and-politics',
  'life-beyond-earth',
  'linguistics',
  'literature',
  'mechanical-and-manufacturing',
  'media-and-communication',
  'mental-health',
  'metascience',
  'music',
  'natural-hazards',
  'oceanography',
  'particle-physics',
  'plant-science',
  'public-health',
  'quantum-information',
  'robotics',
  'semiconductors-and-nanotechnology',
  'sociology',
  'software',
  'soil-and-forestry',
  'statistics',
  'transportation',
  'urban-planning',
  'weather',
  'zoology',
]);

export interface Place {
  /** What OPEN_FIELDS knows the field by. */
  readonly field: string;
  readonly tier: Tier;
  /** The field, and then its part where it has one. The page belongs to the last. */
  readonly rows: readonly [Field, ...Field[]];
}

/** A whole field such as `31`, or null when there is none with that number. */
export function fieldByNumber(number: string): Field | null {
  const field = FIELDS[number];
  if (!field) return null;
  const { id, name, tier } = field;
  return {
    id,
    parent_id: null,
    name: titleCase(name),
    scheme_code: null,
    openalex_id: `fields/${number}`,
    tier,
  };
}

function ownField(id: string): Field | null {
  const own = OWN_FIELDS[id];
  return own
    ? {
        id,
        parent_id: null,
        scheme_code: null,
        openalex_id: null,
        ...own,
        name: titleCase(own.name),
      }
    : null;
}

/** Subfields of OpenAlex that another covers for our readers: the same ground under two names. */
const JOINED_SUBFIELDS: Readonly<Record<string, string>> = {
  '1706': '1709', // Its papers here are on how people learn and work with computers.
  '1710': '1802',
};

/** Where a subfield such as `3106` belongs, or null when OpenAlex has no such number. */
export function placeOfSubfield(subfield: string): Place | null {
  const joined = JOINED_SUBFIELDS[subfield];
  if (joined !== undefined) return placeOfSubfield(joined);
  const own = OWN_ID_OF_SUBFIELD[subfield];
  if (own !== undefined) return placeOfOwnField(own);
  for (const [number, { subfields }] of Object.entries(FIELDS)) {
    const name = subfields[subfield];
    const parent = fieldByNumber(number);
    if (name === undefined || !parent) continue;
    const folded = FOLDED_FIELDS[number];
    if (folded !== undefined) return placeOfOwnField(folded);
    const part: Field = {
      ...parent,
      id: `${parent.id}/${slugify(name)}`,
      parent_id: parent.id,
      name: titleCase(name),
      openalex_id: `subfields/${subfield}`,
    };
    return { field: number, tier: parent.tier, rows: [parent, part] };
  }
  return null;
}

/** One of the fields that OpenAlex does not have, or a part that it lacks, or null. */
export function placeOfOwnField(id: string): Place | null {
  const part = OWN_PARTS[id];
  const parent = part ? (fieldByNumber(part.field) ?? ownField(part.field)) : null;
  if (part && parent) {
    const tier = part.tier ?? parent.tier;
    const row = {
      ...parent,
      id: `${parent.id}/${id}`,
      parent_id: parent.id,
      name: titleCase(part.name),
      openalex_id: part.openalex_id ?? null,
      tier,
    };
    return { field: part.field, tier, rows: [parent, row] };
  }
  const own = ownField(id);
  return own ? { field: id, tier: own.tier, rows: [own] } : null;
}

/** Every code that `placeOfCode` knows. */
export const ALL_CODES: readonly string[] = [
  ...Object.values(FIELDS).flatMap(({ subfields }) => Object.keys(subfields)),
  ...[...Object.keys(OWN_FIELDS), ...Object.keys(OWN_PARTS)].map((id) => `own:${id}`),
];

/** IDs of ours that sources still use, and the field that took the part over. */
const OLD_IDS: Readonly<Record<string, string>> = {
  'climate-change': 'climate',
  'research-on-research': 'metascience',
};

/** Where a code of an adapter belongs: a subfield such as `3106`, or `own:` and one of our IDs. */
export function placeOfCode(code: string): Place | null {
  if (!code.startsWith('own:')) return placeOfSubfield(code);
  const id = code.slice(4);
  return placeOfOwnField(OLD_IDS[id] ?? id);
}
