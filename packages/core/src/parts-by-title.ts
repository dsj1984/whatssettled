import { type Place, placeOfCode, placeOfOwnField } from './fields.ts';

const ANY = /(?:)/;

/**
 * Fields and parts that sources name only as a whole, with the parts that a title leads to. The
 * first that fits wins, so what is narrow comes first. A title that fits none stays where it is.
 */
const BY_TITLE: Readonly<Record<string, readonly (readonly [part: string, words: RegExp])[]>> = {
  education: [
    ['special-needs', /\bspecial (?:needs|education)\b/i],
    ['schools-and-teachers', /\b(?:smaller classes|class size)\b/i],
    ['tutoring', /\b(?:tutor\w*|extra help|teaching in small groups)\b/i],
    [
      'special-needs',
      /\b(?:disabilit\w+|autis\w+|additional needs|struggling learners|included students|(?:emotional|behavioral) disorders)\b/i,
    ],
    [
      'early-childhood',
      /\b(?:pre-?school\w*|pre-?k(?:indergart\w+)?|early (?:years|childhood|education|learning|intervention)|young children(?! who| with)|kindergarten programs|transition to kindergarten|child ?care|day care|head start|school readiness|getting ready for school|preparing young children)\b/i,
    ],
    [
      'education-technology',
      /\b(?:technolog\w+|computers?|online|digital|phones and tablets|electronic screens|video (?:prompting|modeling)|virtual|simulation|automated|generative AI|ICT|DVD|computational thinking)\b/i,
    ],
    [
      'reading',
      /\b(?:read(?:ing|ers?)?|writ(?:e|es|ing|ten|ers)|literacy|spelling|vocabulary|comprehension|letters|print knowledge|phonolog\w+|handwriting|oral language|english|mother tongue|language (?:skills|development|pedagogy|instruction|learn\w+)|additional language|communication|books?|orthography|leseverständnis|text)\b/i,
    ],
    [
      'math-and-science-teaching',
      /\b(?:math\w*|science|algebra\w*|geometry|fractions?|arithmetic|multiplicat\w+|numbers?|numerical|word problem\w*|story problems|graph|physics|chemistry|radiation|strahlung|spatial|statistics|statistical|programming|software|proportion\w*|quantitative)\b/i,
    ],
    [
      'tutoring',
      /\b(?:small groups?|out-of-school-time|programs outside school hours|summer|learning loss|mentoring|fall behind)\b/i,
    ],
    [
      'behavior-and-attendance',
      /\b(?:behaviou?rs?|behave|disruptive|suspen\w+|discipline|attendance|dropping out|staying in school|moving up through school|finishing high school|high school completion|antisocial|group contingenc\w+|class-wide|social(?:-| and )emotional|emotional|social (?:outcomes|student interaction|interaction|anxiety)|student social|belonging|engagement|disaffection|motivat\w+|self-(?:regulation|discipline|control)|attitudes|trauma)\b/i,
    ],
    [
      'college-and-careers',
      /\b(?:college\w*|universit\w+|undergraduates?|graduate|postsecondary|higher education|career\w*|apprentic\w+|employment|earnings|job|credentials?|catch-up courses|degree|earning credits|admissions?|medical education|physiotherapy|residents|adulthood|training and work|skills gaps|interteaching)\b/i,
    ],
    ['teaching-methods', /\bmontessori\b/i],
    [
      'schools-and-teachers',
      /\b(?:teachers?|teacher value-added|school (?:leaders?|autonomy|climate|effects|meals|fees|support)|schools|leadership|failing schools|test data|year-round|in-school|staff|workforce|education systems|professional (?:development|learning)|provi(?:sion|ders)|homogeneous classroom|retention|inter-agency|national income)\b/i,
    ],
    [
      'teaching-methods',
      /\b(?:teach\w*|studying|memory|homework|instruction\w*|learn(?:ing|ers?)?|lessons?|classrooms?|curricul\w+|feedback|interleav\w+)\b/i,
    ],
    ['achievement', ANY],
  ],
  // The lists of physics hold some old questions about the sky.
  astronomy: [
    ['cosmology', /\b(?:universe|cosmic age|baryon|photon underproduction|steady state)\b/i],
    ['solar-system', /\b(?:pioneer anomaly|geocentric|ptolemaic|tychonic)\b/i],
    ['stars', /\b(?:solar neutrino|hipparcos)\b/i],
    ['gravitational-waves', /\bbinary black hole\b/i],
    ['space-signals', /\b(?:gamma-ray bursts?|cosmic rays?)\b/i],
  ],
  climate: [
    [
      'climate-action',
      /\b(?:blue carbon|biochar|charcoal|rock dust|restor(?:ed|ing)|(?:planted|planting) salt marshes|nitrous oxide|covering farm soil|act(?:ing)? on climate change|carbon (?:capture|sequestration)|net zero transition|climate tech|reducing emissions|designating protected)\b/i,
    ],
    [
      'ice-and-sea-level',
      /\b(?:glaciers?|ice sheets?|ice records|(?:land|sea)[- ]ice|gaining ice|permafrost|snow\w*|skiing|sea[- ]levels?|sea (?:\w+ )?(?:rising|fall)|rise of the sea|clathrates|coastal (?:flooding|erosion|risks)|low-lying)\b/i,
    ],
    [
      'climate-effects',
      /^Climate risk:|\b(?:ecosystems?|ecological|species|biodiversity|crops?|cropland|agricultur\w+|food|forests?|(?:wild)?fires?|marine|coral|birds|insects|flowers|plants|vegetation|tundra|animals?|droughts?|drylands?|aridity|floods?|flooding|water|rain(?:fall|s)?|precipitation|heat ?waves?|extreme|hurricanes|hazards?|pollen|infrastructure|impacts?|tipping|working lands|supply chains|resilience|economic crime|environmental status)\b/i,
    ],
    ['warming', ANY],
  ],
  metascience: [
    [
      'peer-review',
      /\b(?:peer review|reviewers?|review reports|rejected|better when a statistician|editor\w*|open-access|open access|scholarly (?:ecosystem|knowledge (?:across|creation))|scientific writing|writing research reports|post-publication|open software|scholarly outputs)\b/i,
    ],
    [
      'trials-and-surveys',
      /\b(?:trials?|trialists?|questionnaires?|recruitment|retention|participants?)\b/i,
    ],
    ['reproducibility', ANY],
  ],
  'hydrology/water-use': [
    ['oceanography', /\b(?:marine|offshore|oceans?|seas?)\b/i],
    ['droughts', /\bdroughts?\b/i],
    ['groundwater', /\b(?:groundwater|aquifers?)\b/i],
    [
      'rivers',
      /\b(?:rivers?|riverine|riverbed|streams?|lakes?|\w*hydropeak\w*|environmental flows|macroinvertebrates)\b/i,
    ],
  ],
  // Lands that old maps show and nobody finds belong to history.
  'urban-planning/geography': [
    [
      'phantom-islands',
      /\breally there\?$|^(?:Buenaventura River|Inland sea of Australia|Island of California|Mountains of Kong|Strait of Anian|Terra Australis)$/,
    ],
  ],
  'transportation/travel': [
    ['road-safety', /\b(?:red light cameras|road accidents|road user safety)\b/i],
  ],
  'law-and-politics/law': [
    [
      'forensic-science',
      /\b(?:forensic\w*|fingerprints?|crime scenes?|DNA|identify or track criminals)\b/i,
    ],
    [
      'crime',
      /\b(?:crim(?:e|es|inal|inals|inality)|offen[cds]\w*|reoffend\w*|prison\w*|custodial|cell|desistance|polic(?:e|ing)|probation|victims?|fraud\w*|corrupt\w*|bribery|violence|violent|knife|abuse|exploitation|traffick\w+|laundering|money mul\w+|illicit|psychoactive|youth (?:justice|diversion)|confessions|terroris\w+|bail|asset recovery|electronic monitoring)\b/i,
    ],
  ],
};

/**
 * Parts that also hold the problems of other subjects whose title names them, so that a list
 * has what the site knows. Each rule looks only in `from`, because the same word means
 * something else elsewhere: "fuel" in a reactor, or "bank" beside a river. A problem keeps
 * the place it has. Without this, a question on batteries filed under chemistry is missing
 * from energy storage.
 */
const ALSO_BY_TITLE: readonly {
  readonly part: string;
  readonly words: RegExp;
  /** IDs of fields or parts. A field stands for its parts too. */
  readonly from: readonly string[];
}[] = [
  {
    part: 'own:tsunamis',
    words: /\btsunamis?\b/i,
    from: ['natural-hazards/disaster-prevention'],
  },
  {
    part: 'own:landslides',
    words: /\b(?:landslides?|debris flows?)\b/i,
    from: ['earth-science/earth-surface-processes', 'physics/soft-matter'],
  },
  {
    part: 'own:gravitational-waves',
    words: /\b(?:gravitational[- ]waves?|merging black holes|black hole mergers|GW\d{6})\b/i,
    from: ['astronomy'],
  },
  {
    part: 'own:plasma',
    words: /\b(?:magnetohydrodynamics|gases conduct electricity)\b/i,
    from: ['physics'],
  },
  {
    part: 'own:soft-matter',
    words: /\b(?:liquid crystals?|colloid\w*)\b/i,
    from: ['condensed-matter-and-optics/condensed-matter'],
  },
  {
    part: 'own:architecture',
    words: /\bopen-plan offices?\b/i,
    from: ['social-sciences'],
  },
  {
    // Electrochemistry.
    part: '1603',
    words: /\b(?:electrochemical\w*|theory of electron transfer)\b/i,
    from: ['chemistry/physical-and-theoretical-chemistry'],
  },
  {
    // Spectroscopy.
    part: '1607',
    words:
      /\b(?:Raman effect|spectral lines|structure of the hydrogen spectrum|Mössbauer effect)(?!\w)/i,
    from: ['physics'],
  },
  {
    // Fuel technology.
    part: '2103',
    words: /\b(?:biodiesel|diesel from algae)\b/i,
    from: ['energy', 'transportation/vehicles'],
  },
  {
    // Control engineering.
    part: '2207',
    words: /\b(?:on Autopilot|electronic stability control|self-driving cars?)\b/i,
    from: ['transportation'],
  },
  {
    // Acoustics.
    part: '3102',
    words: /\b(?:noise|sonar)\b/i,
    from: [
      'agriculture-and-biology/aquatic-science',
      'civil-engineering/architecture',
      'energy',
      'engineering',
      'oceanography',
      'social-sciences/human-factors-and-ergonomics',
    ],
  },
  {
    // Analytical chemistry.
    part: '1602',
    words:
      /\blaborator(?:y|ies) .*\b(?:pesticides|plastic a microplastic|radioactivity of|isotopes|titanium dioxide)\b/i,
    from: ['physics/measurement'],
  },
  {
    part: 'own:measurement',
    words:
      /\b(?:be measured|reliably measure|ways of measuring|instruments disagree|laboratories find different|no calibration)\b/i,
    from: [
      'chemistry/analytical-chemistry',
      'engineering/mechanics-of-materials',
      'engineering/ocean-engineering',
      'materials/ceramics-and-composites',
    ],
  },
  {
    // Statistical physics.
    part: '3109',
    words: /\b(?:dissipative structures|reciprocal relations)\b/i,
    from: ['chemistry'],
  },
  {
    part: 'own:authorship',
    words: /^(?:Did .+ write (?!of )|Who wrote )/,
    from: ['arts-and-humanities/classics', 'history/manuscripts'],
  },
  {
    part: 'own:doubtful-finds',
    words:
      /\b(?:brooch|codex|disc|inscription|ossuary|papyrus|scroll|stone|tablets)\b.*\b(?:ancient|century|early|forgery|old|real)\b/i,
    from: ['arts-and-humanities/classics', 'history/manuscripts'],
  },
  {
    part: 'own:fisheries',
    words: /\b(?:fisher(?:y|ies)|fishing|overfish\w*|bycatch|fish stocks?)\b/i,
    from: [
      'agriculture-and-biology',
      'climate',
      'conservation',
      'ecology',
      'hydrology',
      'oceanography',
      'zoology/animals',
    ],
  },
  {
    part: 'own:semiconductors',
    words:
      /\b(?:semiconductor\w*|band gaps?|transistors?|photonic\w*|lasers?|LEDs?|light-emitting|optical fib\w+)\b/i,
    from: [
      'chemistry',
      'electrical-engineering',
      'materials/electronic-optical-and-magnetic-materials',
      'condensed-matter-and-optics/optics',
      'condensed-matter-and-optics/condensed-matter',
    ],
  },
  {
    part: 'own:nanotechnology',
    words: /\bnano\w+/i,
    from: [
      'chemistry',
      'civil-engineering',
      'electrical-engineering',
      'engineering',
      'environment',
      'materials',
      'pharmacology/chemical-hazards',
      'condensed-matter-and-optics/condensed-matter',
    ],
  },
  {
    part: 'own:energy-storage',
    words: /\b(?:batter(?:y|ies)|supercapacitors?|energy storage|hydrogen storage)\b/i,
    from: [
      'chemistry',
      'electrical-engineering/power',
      'energy/renewable-energy-sustainability-and-the-environment',
      'materials',
      'physics/measurement',
      'transportation/vehicles',
    ],
  },
  {
    part: '1603',
    words:
      /\b(?:electroly\w+|electrochem\w+|corrosion|fuel cells?|electrodes?|anodes?|cathodes?|lithium-ion|sodium-ion|solid-state batteries)\b/i,
    from: [
      'chemical-engineering',
      'electrical-engineering/energy-storage',
      'electrical-engineering/power',
      'energy',
      'materials',
    ],
  },
  {
    part: '2103',
    words: /\b(?:biofuels?|biodiesel|gasoline|diesel(?! generators)|jet fuel|bioethanol)\b/i,
    from: ['chemical-engineering', 'energy', 'engineering', 'transportation/vehicles'],
  },
  {
    part: '2506',
    words: /\b(?:alloys?|steels?|alumin(?:i)?um (?:alloys?|plates?|sheets?)|weld(?:s|ed|ing)?)\b/i,
    from: ['civil-engineering', 'energy', 'engineering'],
  },
  {
    part: '2504',
    words: /\b(?:superconduct\w+|ferro(?:electric|magnet)\w*|semiconductor\w*|dielectric\w*)\b/i,
    from: ['chemistry', 'electrical-engineering', 'condensed-matter-and-optics/condensed-matter'],
  },
  {
    part: 'own:fluids',
    words: /\b(?:turbulen\w+|hydrodynamic\w*|aerodynamic\w*|vort(?:ex|ices))\b/i,
    from: [
      'aerospace',
      'energy/renewable-energy-sustainability-and-the-environment',
      'engineering',
      'physics/soft-matter',
    ],
  },
  {
    part: '2311',
    words: /\b(?:recycl\w+|landfills?|waste(?! (?:heat|gas))|wasting food)\b/i,
    from: [
      'agriculture-and-biology',
      'chemical-engineering',
      'civil-engineering',
      'environment',
      'materials',
    ],
  },
  {
    part: '1108',
    words: /\b(?:fruits?(?! (?:bat|dove))|vegetables?|orchards?|greenhouses?(?! gas))\b/i,
    from: ['agriculture-and-biology', 'conservation', 'plant-science'],
  },
  {
    part: 'own:floods',
    words: /\bflood(?:s|ed|ing)?\b/i,
    from: ['climate', 'earth-science', 'hydrology', 'oceanography', 'weather'],
  },
  {
    part: 'own:landslides',
    words: /\b(?:landslides?|avalanches?)\b/i,
    from: ['climate', 'earth-science', 'weather'],
  },
  {
    part: 'own:droughts',
    words: /\b(?:droughts?|aridity|water scarcity)\b/i,
    from: ['agriculture-and-biology', 'climate', 'ecology', 'hydrology', 'weather'],
  },
  {
    part: 'own:groundwater',
    words: /\b(?:groundwater|aquifers?)\b/i,
    from: ['climate', 'earth-science', 'environment', 'hydrology'],
  },
  {
    part: 'own:rivers',
    words: /\b(?:rivers?|riverine|streams?|lakes?|\w*hydropeak\w*)\b/i,
    from: [
      'agriculture-and-biology/aquatic-science',
      'climate',
      'earth-science/earth-surface-processes',
      'environment',
      'hydrology',
    ],
  },
  {
    part: '1409',
    words: /\b(?:tourism|tourists?)\b/i,
    from: ['climate', 'ecology', 'economics', 'environment'],
  },
  {
    part: '1209',
    words: /\bmuseums?\b/i,
    from: ['business', 'law-and-politics', 'social-sciences'],
  },
  {
    part: '1206',
    words: /\bheritage\b/i,
    from: ['archaeology/anthropology', 'climate', 'social-sciences'],
  },
  {
    part: 'own:ethics',
    words: /\b(?:moral(?:s|ity)?|ethic\w*)\b/i,
    from: ['arts-and-humanities'],
  },
  // What to do, whom to help and which lives to bring about, in titles without either word.
  {
    part: 'own:ethics',
    words:
      /\b(?:cause one death|we ought to do|right to have a child|barely worth living|do we owe|stop wild animals|risk a brain injury|must companies speak)\b/i,
    from: ['arts-and-humanities/philosophy'],
  },
  {
    part: 'own:misinformation',
    words: /\b(?:misinformation|disinformation|fake[- ]news|fact-check\w*|conspirac\w+)\b/i,
    from: ['law-and-politics', 'psychology', 'social-sciences', 'sociology'],
  },
  {
    part: 'own:migration',
    words: /\b(?:migrants?|refugees?|immigra\w+|asylum seekers?)\b/i,
    from: ['economics', 'labor', 'law-and-politics', 'psychology', 'social-sciences', 'sociology'],
  },
  {
    part: 'own:housing',
    words: /\b(?:housing|homeless\w*|evictions?)\b/i,
    from: [
      'economics',
      'labor',
      'law-and-politics',
      'public-health',
      'social-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:poverty',
    words: /\b(?:poverty|cash transfers?|microcredit|microfinance|poor families)\b/i,
    from: [
      'business',
      'decision-sciences/decisions',
      'law-and-politics',
      'psychology',
      'social-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:conflict',
    words:
      /\b(?:(?:civil|cold|world) wars?|position on war|war and politics|peacekeep\w+|terroris\w+|armed conflicts?|political violence|sanctions make)\b/i,
    from: ['economics', 'law-and-politics', 'psychology', 'sociology'],
  },
  {
    part: '3318',
    words: /\b(?:gender\w*|sexis\w+|feminis\w+|mansplaining)\b/i,
    from: [
      'business',
      'economics',
      'labor',
      'law-and-politics',
      'psychology',
      'social-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:families',
    words:
      /\b(?:parenting|foster care|child (?:maltreatment|abuse|welfare|marriage)|maltreated children|family (?:help|law)|divorce)\b/i,
    from: ['economics', 'law-and-politics', 'psychology', 'public-health/social-care', 'sociology'],
  },
  {
    part: '1406',
    words: /\b(?:advertis\w+|marketing|brands?|consumers?)\b/i,
    from: ['business', 'decision-sciences/decisions', 'psychology', 'social-sciences', 'sociology'],
  },
  {
    part: 'own:sleep',
    words: /\b(?:sleep(?!ing sickness)\w*|insomnia|circadian|jet lag)\b/i,
    from: ['biology', 'medicine', 'mental-health', 'neuroscience', 'psychology', 'public-health'],
  },
  {
    part: '1302',
    words: /\b(?:ag(?:e)?ing|longevity|lifespans?)\b/i,
    from: ['biology', 'cell-biology', 'aging-and-longevity/geriatrics', 'neuroscience'],
  },
  {
    part: '2707',
    words:
      /\b(?:acupuncture|herbal|homeopath\w+|chiropract\w+|yoga|massage|tai chi|music therapy|milk thistle)\b/i,
    from: ['medicine', 'mental-health'],
  },
  {
    part: '2708',
    words: /\b(?:(?<!through the )skin|eczema|psoriasis|acne|melanoma|dermat\w+)\b/i,
    from: ['medicine', 'public-health/population-health'],
  },
  {
    part: '2718',
    words:
      /\b(?:telehealth|telemedicine|electronic (?:health|medical) records?|apps?|text messag\w+)\b/i,
    from: ['medicine', 'mental-health', 'public-health/population-health'],
  },
  {
    part: '2720',
    words:
      /\b(?:ana?emia|leuk(?:a)?emia|lymphoma|myeloma|h(?:a)?emophilia|sickle cell|blood clots?|thrombocyt\w+)\b/i,
    from: ['medicine'],
  },
  {
    part: '2741',
    words: /\b(?:MRI|CT scans?|PET scans?|imaging|ultrasound|mammogra\w+)\b/i,
    from: ['medicine'],
  },
  {
    part: '2747',
    words: /\btransplant\w*\b/i,
    from: ['immunology-and-microbiology', 'medicine'],
  },
  {
    part: '2404',
    words: /\b(?:bacteri\w+|microbio\w+|biofilms?|probiotics?)\b/i,
    from: [
      'agriculture-and-biology/veterinary-medicine',
      'biology',
      'medicine/dentistry',
      'infectious-diseases',
    ],
  },
  {
    part: '2405',
    words:
      /\b(?:malaria|(?<!brood )parasit\w+|schistosom\w+|leishman\w+|hookworms?|Chagas|sleeping sickness)\b/i,
    from: ['agriculture-and-biology/veterinary-medicine', 'infectious-diseases', 'zoology/animals'],
  },
  {
    part: '2406',
    words: /\b(?:virus\w*|viral|HIV|influenza|COVID-19|SARS-CoV-2|measles|hepatitis [BC])\b/i,
    from: ['biology', 'infectious-diseases'],
  },
  // Studies of robots, AI and screens come from every field that uses them.
  {
    part: 'own:robotics',
    words: /\b(?:robot\w*|exoskeletons?|driverless|self-driving|drones?)\b/i,
    from: [
      'aerospace',
      'education',
      'engineering',
      'labor',
      'medicine',
      'psychology',
      'social-sciences',
      'transportation',
    ],
  },
  {
    part: 'own:ai-in-society',
    // "Ai" is also a place in the Bible and a painter.
    words: /\bAI\b|\b(?:[Aa]rtificial intelligence|[Cc]hatbots?|[Ll]anguage models?|ChatGPT)\b/,
    from: [
      'business',
      'decision-sciences',
      'economics',
      'education',
      'labor',
      'law-and-politics',
      'medicine',
      'psychology',
      'public-health',
      'social-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:machine-learning',
    words: /\bAI\b|\b(?:[Mm]achine learning|[Dd]eep learning|[Nn]eural networks?)\b/,
    from: [
      'civil-engineering',
      'electrical-engineering',
      'energy',
      'engineering',
      'materials',
      'physics',
      'transportation',
      'weather',
    ],
  },
  {
    part: '1709',
    words:
      /\b(?:virtual reality|augmented reality|smartphones?|video games?|touchscreens?|brain-computer|humanlike character|user interfaces?|computer explain)\b/i,
    from: [
      'education',
      'engineering',
      'medicine',
      'psychology',
      'public-health',
      'mental-health',
      'social-sciences',
      'transportation',
    ],
  },
  {
    part: '1708',
    words:
      /\b(?:(?<!film on )computer chips?|memory chips?|earlier chips|transistors?|processors?|build a computer)\b/i,
    from: ['electrical-engineering', 'materials', 'physics'],
  },
  {
    part: '1705',
    words:
      /\b(?:wireless|5G|6G|radio (?:beams?|sensors?)|low-power radio|satellite internet|broadband|(?<!the )internet architecture)\b/i,
    from: [
      'civil-engineering',
      'economics',
      'electrical-engineering',
      'engineering',
      'law-and-politics',
    ],
  },
  {
    part: '1711',
    words:
      /\b(?:muscle signals?|brain signals?|brain-computer|radio (?:beams?|sensors?)|radar|speech recognition|noise cancel\w*|without a speed sensor|clip-on sensors)\b/i,
    from: ['aerospace', 'electrical-engineering', 'engineering', 'medicine', 'transportation'],
  },
  {
    part: 'own:software-engineering',
    words:
      /\b(?:software|code review|continuous integration|defects? (?:reports?|using)|design patterns|CodeBERT|co-changes)\b/i,
    from: ['computer-science', 'decision-sciences'],
  },
  {
    part: 'own:computational-science',
    words:
      /\b(?:simulat(?:e|ed|es|ing|ions?)|computer models?|digital twins?|computational (?:model\w*|tools|toxicology))\b/i,
    from: [
      'aerospace',
      'chemical-engineering',
      'electrical-engineering',
      'energy',
      'engineering',
      'environment',
      'materials',
      'physics',
      'weather',
    ],
  },
  {
    part: 'own:decisions',
    words:
      /\b(?:decision[- ]making|(?<!clinical )decision support|particular policy decisions|(?:people’s|individuals’|participant’s|public’s) decisions?|policy makers decide|nudges?)\b/i,
    from: [
      'business',
      'criminology',
      'economics',
      'environment',
      'hydrology',
      'law-and-politics',
      'medicine',
      'public-health',
      'social-sciences',
    ],
  },
  {
    part: '1803',
    words:
      /\b(?:supply chains?|suppliers|procurement|logistics|scheduling|waiting times?|operations be optimized)\b/i,
    from: [
      'aerospace',
      'business',
      'climate',
      'energy',
      'mechanical-and-manufacturing/manufacturing',
      'immunology-and-microbiology',
      'medicine',
      'public-health',
    ],
  },
  {
    part: '1802',
    words:
      /\b(?:digital (?:technolog\w+|services?|systems?|platforms?|tools?)|data (?:sharing|systems?)|electronic communication|information systems?|blockchain|clinical decision support)\b/i,
    from: [
      'agriculture-and-biology',
      'business',
      'criminology',
      'education',
      'electrical-engineering',
      'law-and-politics',
      'medicine',
      'public-health',
      'social-sciences',
      'transportation',
    ],
  },
  {
    part: '3108',
    words:
      /\b(?:radiation|radioactive (?:elements?|waste)|radon|x-rays and gamma rays|ultraviolet (?:[a-c] )?light)\b/i,
    from: [
      'chemistry/electrochemistry',
      'chemistry/inorganic-chemistry',
      'energy',
      'engineering',
      'environment',
      'materials',
      'pharmacology/chemical-hazards',
    ],
  },
  {
    part: '1507',
    words:
      /\b(?:bubbles?|boiling well|cooling by evaporation|heat transfer|jets of fluid|jet of liquid|tiny jets)\b/i,
    from: [
      'civil-engineering/buildings',
      'mechanical-and-manufacturing/mechanical-engineering',
      'fluids-and-acoustics/fluids',
    ],
  },
  {
    part: '2206',
    words:
      /\b(?:computer models?|detailed (?:flow )?simulations?|simulated membrane|one simulation)\b/i,
    from: [
      'aerospace',
      'chemical-engineering/filtration-and-separation',
      'civil-engineering/architecture',
      'electrical-engineering/energy-storage',
      'mechanical-and-manufacturing/mechanical-engineering',
      'physics/measurement',
    ],
  },
  {
    part: 'own:birds',
    words: /\b(?:birds?|avian|seabirds?|songbirds?|waterfowl|raptors)\b/i,
    from: [
      'agriculture-and-biology/aquatic-science',
      'cell-biology/development-of-life',
      'conservation',
      'ecology',
      'hydrology/rivers',
      'zoology/animals',
    ],
  },
  {
    part: 'own:species',
    words:
      /\b(?:mammals?|bats?|whales?|dolphins?|primates?|rodents?|elephants?|deer|wolves|seals)\b/i,
    from: ['conservation', 'ecology', 'zoology/animals'],
  },
  {
    part: '1304',
    words:
      /\b(?:ion channels?|protein folding|molecular motors?|membrane (?:potential|voltage))\b/i,
    from: ['biology', 'cell-biology', 'neuroscience'],
  },
  {
    part: '2402',
    words:
      /\b(?:(?<!without )ferment\w*|bioreactors?|bioremediat\w*|composting|biogas|anaerobic digest\w*)\b/i,
    from: [
      'agriculture-and-biology',
      'biology',
      'chemical-engineering',
      'energy',
      'environment',
      'immunology-and-microbiology/microbiology',
    ],
  },
  {
    part: '2713',
    words: /\b(?:epidemiolog\w*|(?<!reduce the )incidence|prevalence)\b/i,
    from: [
      'agriculture-and-biology/veterinary-medicine',
      'immunology-and-microbiology',
      'medicine',
    ],
  },
  {
    part: '2721',
    words: /\b(?:liver(?! flukes?)|hepat\w+|cirrhosis|bile ducts?|biliary)\b/i,
    from: ['immunology-and-microbiology/virology', 'medicine', 'pharmacology/drugs'],
  },
  {
    // What the injuries and remains of a person show.
    part: '2734',
    words:
      /\b(?:bite marks?|front teeth|bit|bites|bloodstains?|old bones|person died|autops\w+)\b/i,
    from: ['criminology/forensic-science'],
  },
  {
    part: '2803',
    words:
      /\b(?:antidepressants?|antipsychotics?|lithium|ketamine|psilocybin|clozapine|lamotrigine|electroconvulsive|brain stimulation|gene tests?|brain scan)\b/i,
    from: ['mental-health/psychiatry'],
  },
  {
    part: '2805',
    words:
      /\b(?:brain|neural|neuro(?:cognitive|imaging)|cort(?:ex|ical)|cortico-limbic|hippocamp\w+|fMRI|EEG|transcranial|error-related)\b/i,
    from: ['psychology/memory-and-perception'],
  },
  {
    part: '2806',
    words: /\b(?:early in life|as pups)\b/i,
    from: ['neuroscience/behavioral-neuroscience'],
  },
  {
    part: '3203',
    words:
      /\b(?:psychotherap\w+|cognitive[- ]behaviou?ral|talking therap\w+|psychological (?:interventions?|treatments?|therap\w+)|exposure therapy)\b/i,
    from: ['medicine', 'mental-health/psychiatry'],
  },
  {
    part: 'own:semiconductors',
    words:
      /\b(?:perovskite solar|silicon (?!dioxide|carbide|anode)|(?:computer|memory|silicon|brain-like) chips?|quantum dots?|graphene)\b/i,
    from: [
      'computer-science/hardware-and-architecture',
      'electrical-engineering/electronics',
      'energy/renewable-energy-sustainability-and-the-environment',
      'materials/electronic-optical-and-magnetic-materials',
      'materials/materials-chemistry',
    ],
  },
  {
    part: 'own:nanotechnology',
    words: /\b(?:nano(?!h|m\b|second)\w+|quantum dots?|graphene)\b/i,
    from: [
      'chemical-engineering',
      'chemistry/physical-and-theoretical-chemistry',
      'energy',
      'materials',
      'condensed-matter-and-optics/condensed-matter',
      'physics/measurement',
      'physics/plasma',
    ],
  },
  {
    // Biomedical engineering.
    part: '2204',
    words:
      /\b(?:stents?|prosthe(?:sis|ses|tic)|pacemakers?|defibrillators?|(?:cochlear|dental|bone conduction|steroid) implants?|hearing aids?|exoskeletons?|insulin pumps?|brain-computer|tissue engineering|heart valves?(?! disease)|braces|aligners|3D[- ]printed (?:dental|zirconia)|microprocessor knees)\b/i,
    from: ['computer-science', 'medicine', 'neuroscience'],
  },
  {
    // How people use computers.
    part: '1709',
    words:
      /\b(?:chatbots?|social robots?|people and (?:AI|robots)|human-AI|self-driving cars? (?:signal|need)|toward self-driving|charts? (?:placed|that can)|visuali[sz]ations?|trust (?:in AI|an? AI)|(?:robots|AI) .*understandable explanations|understandable explanations|user (?:trust|motivations)|what do users|types of users|health apps?|self-help apps?|an app or the car)\b/i,
    from: [
      'artificial-intelligence',
      'computer-science',
      'medicine',
      'mental-health',
      'psychology',
      'public-health',
      'transportation',
    ],
  },
  {
    // Demography.
    part: '3317',
    words:
      /\b(?:birth rates?|(?:fertility|family) (?:expectations|decline)|contraception on fertility|childless\w*|child marriage|married persons|marriage (?:bans|duration|market|effect|networks)|divorced?|cohabit\w*|having children|family size|(?<!active )life expectancy among|mortality, and migration)\b/i,
    from: [
      'economics',
      'education/college-and-careers',
      'public-health',
      'social-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:migration',
    words:
      /\b(?:(?:forced|labor|returns to|facilitating) migration|migration (?:bias|processes)|emigrat\w*|immigration|migration, multiculturalism|importan\w+ is migration)\b/i,
    from: [
      'criminology',
      'economics',
      'environment',
      'hydrology/water-use',
      'law-and-politics',
      'social-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:life-beyond-earth',
    words:
      /\b(?:origins? of life|habitab\w+|habitable zone|biosignatures?|biological precursor|alien minds|aliens|life found beyond earth|last universal common ancestor|(?:water|ocean) sterile|molecules of life)\b/i,
    from: ['aerospace', 'ancient-life', 'astronomy', 'biology', 'decision-sciences', 'ecology'],
  },
  {
    part: 'own:fluids',
    words:
      /\b(?:turbulen\w+|hydrodynamic (?!limits)\w*|hydrodynamics|vort(?:ex|ices) in plasma|rogue waves|ocean waves|breaking waves?|boundary layers?(?=\]| over)|cavitation|rising bubbles|supercritical fluids|waves seen on wings|shock wave on a wing|(?:near|at) the speed of sound|stirs the gas|multicomponent fluids|fluid behavior|generate fluid flow|flow simulations|blood flow|flow over|flow-induced|(?:breaking|extreme) wave|wakes of|waves push|active flows|debris flow|drops slide)\b/i,
    from: [
      'astronomy',
      'biology/biophysics',
      'chemical-engineering',
      'computer-science/computational-science',
      'earth-science/geophysics',
      'energy',
      'engineering',
      'hydrology/water-use',
      'materials/surfaces-coatings-and-films',
      'oceanography',
      'particle-physics',
      'physics/plasma',
      'physics/soft-matter',
      'weather',
    ],
  },
  {
    // Acoustics.
    part: '3102',
    words:
      /\b(?:noise|sonar|acoustic signatures|ultrasonic|mysterious sound|concert hall|violin sounds|sound of a stradivari|sounds of a 3D printer|noisy, echoing|cues in a sound|scores of how close a sound|noisy place)\b/i,
    from: [
      'aerospace',
      'computer-science/signal-processing',
      'engineering',
      'music',
      'public-health',
      'zoology/animals',
    ],
  },
  {
    // Communication.
    part: '3315',
    words:
      /\b(?:social media|mass media|media (?:messages|coverage)|news media|television(?! camera|.*surveillance)|messages against|credibility of news|facebook|twitter)\b(?!.*\bCCTV\b)/i,
    from: [
      'business/marketing',
      'criminology',
      'law-and-politics',
      'medicine/health-informatics',
      'mental-health',
      'psychology',
      'public-health',
      'sociology',
    ],
  },
  {
    // Soil science.
    part: '1111',
    words: /\bsoils?\b(?!.* Project”)/i,
    from: [
      'climate',
      'conservation',
      'ecology',
      'environment',
      'hydrology/droughts',
      'plant-science',
    ],
  },
  {
    // Forestry.
    part: '1107',
    words:
      /\b(?:(?<!kelp |mangrove |rain)forests?(?! (?:rings|catchment))|logging|planting trees|deforestation)\b/i,
    from: [
      'climate',
      'conservation/nature-conservation',
      'ecology/ecosystems',
      'environment',
      'hydrology/floods',
      'hydrology/rivers',
      'hydrology/water-use',
    ],
  },
  {
    // Questions that studies and trials answer, where the other part holds programs that were run.
    part: 'own:cyber-threats',
    words:
      /\b(?:jailbreak\w*|backdoor(?:s|ed)?|poisoning attacks?|prompt injection|system prompts|cyber(?:attacks?| security)|phishing|watermark\w*|extraction attacks?|inference attacks?|secure code|secure coding|security holes|secure software|security research|security and privacy|information security|algorithmic secrets|AI security|differential privacy|contextual privacy|developer privacy|private data|privacy (?:protection|of users)|carry out an attack|guard a chatbot|resistance to attacks|vulnerable to attacks|against attacks|to attack\?|harder to attack|(?:machine|model) unlearning|unlearn|private photos|resist tampering|resists quantum|reduce fraud|non-robust)\b/i,
    from: [
      'artificial-intelligence',
      'business',
      'computer-science',
      'decision-sciences/information-systems-and-management',
      'software',
      'sociology/society',
    ],
  },
  // Research about research itself. A study that repeats another stays with what it is about.
  {
    part: 'own:peer-review',
    words:
      /\b(?:peer review|publication count|scholarly publications|(?:papers?|articles?) cited|open access|journal quality|economics journals|academic editors|google scholar|links in scientific papers|(?:get|researchers who) tweet|get cited|publishing while female)\b/i,
    from: [
      'artificial-intelligence/ai-in-society',
      'computer-science',
      'decision-sciences',
      'human-computer-interaction',
      'social-sciences/library-and-information-sciences',
      'sociology',
    ],
  },
  {
    part: 'own:trials-and-surveys',
    words: /\b(?:web surveys?|surveys answered by AI|access to clinical trials)\b/i,
    from: ['cancer/oncology', 'sociology', 'statistics/statistical-methods'],
  },
  {
    part: 'own:reproducibility',
    words:
      /\b(?:replicability|\(non\)replicable|accept replications|p-hacking|publication bias|keep analyzing until|open data (?:badge|mean)|findings will hold up|once they are retracted|reuse the data of others|same results from the same|slips in their statistics|social scientists’ forecasts|sharing between scientists|open science|knowledge level of effect size|literacy in research methodology|research published in key journals|rigor and reproducibility)\b/i,
    from: [
      'arts-and-humanities',
      'business',
      'computer-science',
      'decision-sciences',
      'education',
      'electrical-engineering',
      'human-computer-interaction',
      'physics/measurement',
      'psychology',
      'social-sciences',
      'statistics/statistical-methods',
    ],
  },
  {
    // Cities and planning. Animals in cities and the health of their people stay where they are.
    part: '3322',
    words:
      /\b(?:(?:coastal|do) cities|city mobility|(?<!rural and )urban (?:agriculture|air|coastal|experiments|flood|planning|population|regeneration|scale|trail)|spatial planning|housing environment|blue-green infrastructure|streets? (?:is redesigned|are closed|noticeably)|neighborhoods that are|lower the amount of traffic|30 km\/h|speed limits in towns|low emission zones|(?:walking and|walking or) cycling|road space|building more roads|use their cars less|traffic calming)\b/i,
    from: [
      'agriculture-and-biology/horticulture',
      'energy',
      'hydrology/water-use',
      'natural-hazards/floods',
      'public-health/population-health',
      'transportation',
      'weather/atmosphere',
    ],
  },
];

/**
 * Fields and parts that were in a larger field. A rule that looks in the larger one means them
 * too. A part goes before its field, where the parts came from several.
 */
const LIFTED: Readonly<Record<string, string>> = {
  'aging-and-longevity/aging': 'biology',
  'aging-and-longevity/geriatrics': 'medicine',
  'biochemistry-and-biophysics': 'biology',
  'biomedical-engineering/bioengineering': 'chemical-engineering',
  'biomedical-engineering/biomaterials': 'materials',
  'biomedical-engineering/medical-engineering': 'engineering',
  cancer: 'medicine',
  'condensed-matter-and-optics': 'physics',
  conflict: 'law-and-politics',
  cybersecurity: 'computer-science',
  'demography-and-migration': 'social-sciences',
  'fluids-and-acoustics': 'physics',
  'fluids-and-acoustics/fluid-flow': 'chemical-engineering',
  'human-computer-interaction': 'computer-science',
  'infectious-diseases': 'medicine',
  'life-beyond-earth': 'astronomy',
  'mechanical-and-manufacturing': 'engineering',
  'media-and-communication': 'social-sciences',
  metascience: 'social-sciences',
  'particle-physics': 'physics',
  robotics: 'computer-science',
  'semiconductors-and-nanotechnology/nanotechnology': 'engineering',
  'semiconductors-and-nanotechnology/semiconductors': 'electrical-engineering',
  'soil-and-forestry': 'agriculture-and-biology',
  'urban-planning': 'social-sciences',
};

const isIn = (id: string, from: readonly string[]) => {
  const larger = LIFTED[id] ?? LIFTED[id.split('/')[0] ?? ''];
  return from.some((each) => id === each || id.startsWith(`${each}/`) || larger === each);
};

/** Lists of thousands of names, where a word is part of the name of a gene or an animal. */
const NAMES = [
  'cancer/cancer-research',
  'biology/genetics',
  'biology/molecular-biology',
  'conservation/lost-species',
  'genetic-conditions',
];

/**
 * The places that a title adds to those a page has. A page keeps one tier, so a place in
 * another is left out.
 */
export function alsoByTitle(places: readonly Place[], title: string): Place[] {
  const ids = new Set(places.map((place) => place.rows.at(-1)?.id ?? ''));
  if ([...ids].some((id) => isIn(id, NAMES))) return [];
  return ALSO_BY_TITLE.filter(
    ({ words, from }) => [...ids].some((id) => isIn(id, from)) && words.test(title),
  )
    .flatMap(({ part }) => placeOfCode(part) ?? [])
    .filter(({ tier, rows }) => {
      const id = rows.at(-1)?.id ?? '';
      if (tier !== places[0]?.tier || ids.has(id)) return false;
      // Two rules can lead to the same part.
      ids.add(id);
      return true;
    });
}

/** The narrower place that a title leads to, or the same place. */
export function narrowedByTitle(place: Place, title: string): Place {
  const parts = BY_TITLE[place.rows.at(-1)?.id ?? ''];
  // A rated program is about what it should improve, and not about the words in its name.
  const about = title.startsWith('Effect of ') ? (title.split(' on ').at(-1) ?? title) : title;
  const part = parts?.find(([, words]) => words.test(about))?.[0];
  return (part === undefined ? null : placeOfOwnField(part)) ?? place;
}
