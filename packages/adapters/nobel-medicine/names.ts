import type { NobelEntry } from '@whatssettled/adapter-kit';

/**
 * The prizes for finding out how the body, a germ or an illness works, by year and first
 * laureate. The rules for medicine allow no text by an AI, so every title is a part of what
 * the prize itself says, and a test holds that.
 *
 * Left out on purpose:
 * - 1926, a parasite said to cause cancer, and 1949, lobotomy: both discredited.
 * - 1903, 1927, 1934 and 1948: light, malaria and liver as treatments, and DDT, all given up.
 * - 1922, the prize for lactic acid in the muscle: its account of how muscles get energy fell.
 * - 1959: the enzyme named for RNA turned out not to make it in cells.
 * - Other prizes for treatments, operations, devices and methods. "Accepted by the field"
 *   beside a treatment would read as advice. Insulin and two antibiotics stay, as substances.
 */
export const LISTED_UNTIL = 2026;

export const ENTRIES: Readonly<Record<string, NobelEntry>> = {
  '1902-294': { title: 'Work on malaria', subfield: '2405' },
  '1904-296': { title: 'Physiology of digestion', subfield: '1314' },
  '1905-297': { title: 'Discoveries in relation to tuberculosis', subfield: '2404' },
  '1906-298': { title: 'Structure of the nervous system', subfield: '2804' },
  '1907-300': { title: 'The role played by protozoa in causing diseases', subfield: '2405' },
  '1908-301': { title: 'Work on immunity', subfield: '2403' },
  '1910-304': { title: 'Cell chemistry', subfield: '1307' },
  '1911-305': { title: 'Dioptrics of the eye', subfield: '2731', also: ['2809'] },
  '1913-307': { title: 'Anaphylaxis', subfield: '2723' },
  '1914-308': { title: 'Vestibular apparatus', subfield: '2733', also: ['2809'] },
  '1919-309': { title: 'Discoveries relating to immunity', subfield: '2403' },
  '1920-310': { title: 'Capillary motor regulating mechanism', subfield: '1314' },
  '1922-311': { title: 'Production of heat in the muscle', subfield: '1314' },
  '1923-313': { title: 'Insulin', subfield: '2712', also: ['1310'] },
  '1924-315': { title: 'Mechanism of the electrocardiogram', subfield: '2705', also: ['1314'] },
  '1928-318': { title: 'Work on typhus', subfield: '2725', also: ['2713'] },
  '1929-319': { title: 'Antineuritic vitamin', subfield: '2916' },
  '1929-320': { title: 'Growth-stimulating vitamins', subfield: '2916' },
  '1930-321': { title: 'Human blood groups', subfield: '2720' },
  '1931-322': { title: 'Respiratory enzyme', subfield: '1303' },
  '1932-323': { title: 'Functions of neurons', subfield: '2804' },
  '1933-325': { title: 'The role played by the chromosome in heredity', subfield: '1311' },
  '1935-329': { title: 'Organizer effect in embryonic development', subfield: '1309' },
  '1936-330': { title: 'Chemical transmission of nerve impulses', subfield: '2804' },
  '1937-332': { title: 'Biological combustion processes', subfield: '1303' },
  '1938-333': {
    title: 'Sinus and aortic mechanisms in the regulation of respiration',
    subfield: '1314',
    also: ['2807'],
  },
  '1943-335': { title: 'Discovery of vitamin K', subfield: '2916' },
  '1943-336': { title: 'Chemical nature of vitamin K', subfield: '1303' },
  '1944-337': { title: 'Functions of single nerve fibres', subfield: '2804', also: ['1304'] },
  '1945-339': { title: 'Penicillin', subfield: '2725', also: ['2402'] },
  '1946-342': { title: 'Mutations by means of X-ray irradiation', subfield: '1311' },
  '1947-343': { title: 'Catalytic conversion of glycogen', subfield: '1303' },
  '1947-345': {
    title: 'Hormone of the anterior pituitary lobe in the metabolism of sugar',
    subfield: '1310',
    also: ['2807'],
  },
  '1949-347': {
    title: 'Functional organization of the interbrain',
    subfield: '2804',
    also: ['2807'],
  },
  '1950-349': { title: 'Hormones of the adrenal cortex', subfield: '1310' },
  '1951-352': { title: 'Discoveries concerning yellow fever', subfield: '2725' },
  '1952-353': { title: 'Streptomycin', subfield: '2725', also: ['2402'] },
  '1953-354': { title: 'Citric acid cycle', subfield: '1303' },
  '1953-355': { title: 'Co-enzyme A', subfield: '1303' },
  '1954-356': {
    title: 'Ability of poliomyelitis viruses to grow in cultures of various types of tissue',
    subfield: '2406',
  },
  '1955-359': { title: 'Oxidation enzymes', subfield: '1303' },
  '1956-360': { title: 'Pathological changes in the circulatory system', subfield: '2705' },
  '1958-364': { title: 'Genes act by regulating definite chemical events', subfield: '1311' },
  '1958-366': {
    title: 'Genetic recombination and the organization of the genetic material of bacteria',
    subfield: '1311',
  },
  '1960-369': { title: 'Acquired immunological tolerance', subfield: '2403', also: ['2747'] },
  '1961-371': { title: 'Stimulation within the cochlea', subfield: '2809' },
  '1962-372': { title: 'Molecular structure of nucleic acids', subfield: '1312' },
  '1963-375': {
    title:
      'Excitation and inhibition in the peripheral and central portions of the nerve cell membrane',
    subfield: '2804',
    also: ['1304'],
  },
  '1964-378': { title: 'Cholesterol and fatty acid metabolism', subfield: '1303' },
  '1965-380': { title: 'Genetic control of enzyme and virus synthesis', subfield: '1312' },
  '1966-383': { title: 'Tumour-inducing viruses', subfield: '1306' },
  '1967-385': { title: 'Visual processes in the eye', subfield: '2809' },
  '1968-388': { title: 'Genetic code and its function in protein synthesis', subfield: '1312' },
  '1969-391': {
    title: 'Replication mechanism and the genetic structure of viruses',
    subfield: '2406',
  },
  '1970-394': {
    title: 'Humoral transmitters in the nerve terminals',
    subfield: '2804',
    also: ['2807'],
  },
  '1971-397': { title: 'Mechanisms of the action of hormones', subfield: '1310' },
  '1972-398': { title: 'Chemical structure of antibodies', subfield: '2403' },
  '1974-403': { title: 'Structural and functional organization of the cell', subfield: '1307' },
  '1975-406': {
    title: 'Interaction between tumour viruses and the genetic material of the cell',
    subfield: '1306',
  },
  '1976-409': {
    title: 'Origin and dissemination of infectious diseases',
    subfield: '2725',
    also: ['2713'],
  },
  '1977-411': {
    title: 'Peptide hormone production of the brain',
    subfield: '1310',
    also: ['2807'],
  },
  '1978-414': { title: 'Restriction enzymes', subfield: '1312' },
  '1980-419': {
    title: 'Structures on the cell surface that regulate immunological reactions',
    subfield: '2403',
    also: ['2747'],
  },
  '1981-422': { title: 'Functional specialization of the cerebral hemispheres', subfield: '2805' },
  '1981-423': {
    title: 'Information processing in the visual system',
    subfield: '2805',
    also: ['2809'],
  },
  '1982-425': { title: 'Prostaglandins', subfield: '1303' },
  '1983-428': { title: 'Mobile genetic elements', subfield: '1311' },
  '1984-429': { title: 'Development and control of the immune system', subfield: '2403' },
  '1985-432': { title: 'Regulation of cholesterol metabolism', subfield: '1303' },
  '1986-434': { title: 'Growth factors', subfield: '1307', also: ['1309'] },
  '1987-436': { title: 'Generation of antibody diversity', subfield: '2403' },
  '1989-440': { title: 'Cellular origin of retroviral oncogenes', subfield: '1306' },
  '1991-444': { title: 'Single ion channels in cells', subfield: '1307', also: ['1304'] },
  '1992-446': { title: 'Reversible protein phosphorylation', subfield: '1303' },
  '1993-448': { title: 'Split genes', subfield: '1312' },
  '1994-450': { title: 'G-proteins', subfield: '1307' },
  '1995-452': { title: 'Genetic control of early embryonic development', subfield: '1309' },
  '1996-455': { title: 'Specificity of the cell mediated immune defence', subfield: '2403' },
  '1997-457': { title: 'Prions', subfield: '2725' },
  '1998-458': { title: 'Nitric oxide as a signalling molecule', subfield: '2705', also: ['1314'] },
  '1999-461': {
    title:
      'Proteins have intrinsic signals that govern their transport and localization in the cell',
    subfield: '1307',
  },
  '2000-722': {
    title: 'Signal transduction in the nervous system',
    subfield: '2804',
    also: ['2805'],
  },
  '2001-735': { title: 'Key regulators of the cell cycle', subfield: '1307' },
  '2002-750': { title: 'Organ development and programmed cell death', subfield: '1309' },
  '2004-774': { title: 'Odorant receptors', subfield: '2809' },
  '2005-789': { title: 'Helicobacter pylori', subfield: '2715' },
  '2006-802': { title: 'RNA interference', subfield: '1312' },
  '2008-823': { title: 'Human papilloma viruses', subfield: '2725' },
  '2008-824': { title: 'Human immunodeficiency virus', subfield: '2725' },
  '2009-835': { title: 'Telomeres and the enzyme telomerase', subfield: '1312', also: ['1302'] },
  '2011-861': { title: 'Activation of innate immunity', subfield: '2403' },
  '2011-863': { title: 'Dendritic cell', subfield: '2403' },
  '2012-874': { title: 'Mature cells can be reprogrammed to become pluripotent', subfield: '1309' },
  '2013-884': { title: 'Vesicle traffic', subfield: '1307' },
  '2014-903': { title: 'Positioning system in the brain', subfield: '2805' },
  '2016-927': { title: 'Mechanisms for autophagy', subfield: '1307' },
  '2017-938': { title: 'Molecular mechanisms controlling the circadian rhythm', subfield: '1312' },
  '2019-970': { title: 'How cells sense and adapt to oxygen availability', subfield: '1307' },
  '2020-985': { title: 'Hepatitis C virus', subfield: '2725' },
  '2021-997': { title: 'Receptors for temperature and touch', subfield: '2809' },
  '2022-1011': { title: 'Genomes of extinct hominins', subfield: '1311' },
  '2024-1035': { title: 'microRNA', subfield: '1312' },
  '2025-1047': { title: 'Peripheral immune tolerance', subfield: '2403' },
};
