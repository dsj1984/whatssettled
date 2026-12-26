/**
 * What we take from each category, with the questions in our words. Only the names here get a page:
 * a new entry waits until somebody words it, one that is dropped loses its position, and nothing
 * breaks until then. Works stolen since 1977 are left out, and so are problems of philosophy that
 * `open-questions` has.
 */
export interface Entry {
  /** The name of the entry in its category. */
  readonly find: string;
  readonly title: string;
  /** Null when the title says enough. */
  readonly question: string | null;
  /** The answer, for a question that is settled. */
  readonly answer: string | null;
}

interface Category {
  readonly subfield: string;
  /** What being in the category says of an entry. */
  readonly word: string;
  readonly entries: Readonly<Record<string, Entry>>;
}

type Row = readonly [
  id: string,
  find: string,
  title: string,
  question?: string | null,
  answer?: string,
];

const entries = (rows: readonly Row[]): Readonly<Record<string, Entry>> =>
  Object.fromEntries(
    rows.map(([id, find, title, question = null, answer = null]) => [
      id,
      { find, title, question, answer },
    ]),
  );

export const QUESTIONS: Readonly<Record<string, Category>> = {
  'Category:Philosophical_problems': {
    subfield: '1211',
    word: 'philosophical problem',
    entries: entries([
      ['is-ought', 'Is–ought problem', 'Can facts alone tell us what we ought to do?'],
      [
        'problem-of-evil',
        'Problem of evil',
        'How can there be evil if there is a good and almighty God?',
      ],
      ['other-minds', 'Problem of other minds', 'How can we know that other people have minds?'],
      ['mental-causation', 'Problem of mental causation', 'How can a thought move a body?'],
      [
        'future-contingents',
        'Problem of future contingents',
        'Is it already true or false what will happen tomorrow?',
      ],
      [
        'freges-puzzles',
        "Frege's puzzles",
        'How can two names for one thing tell us something new?',
        'That the morning star is the evening star was a discovery, and yet both names mean the same planet. What did people learn?',
      ],
      ['frame-problem', 'Frame problem', 'How does a mind know what an action leaves unchanged?'],
      ['trolley-problem', 'Trolley problem', 'May you cause one death to save five people?'],
      [
        'swamping-problem',
        'Swamping problem',
        'Why is knowledge worth more than a belief that happens to be true?',
      ],
      [
        'linguistic-relativity',
        'Linguistic relativity',
        'Does the language we speak shape how we think?',
      ],
      [
        'duhem-quine',
        'Duhem–Quine thesis',
        'Can a scientific theory be tested on its own?',
        'A failed test may be the fault of the theory, or of something else that was taken for granted. Can we ever tell which?',
      ],
      ['meaning-of-life', 'Meaning of life', 'What is the meaning of life?'],
      [
        'disagreement',
        'Disagreement (epistemology)',
        'Should you doubt your view when an equally informed person disagrees?',
      ],
      [
        'identification-problem',
        "Benacerraf's identification problem",
        'Which things, if any, are the numbers?',
        'Numbers can be built from sets in many ways that all work. Is any one of them what numbers really are?',
      ],
      ['bradleys-regress', "Bradley's regress", 'What ties a thing to its properties?'],
      [
        'absolute-generality',
        'Absolute generality',
        'Can we ever speak about absolutely everything?',
      ],
      [
        'religious-language',
        'Problem of religious language',
        'Can words made for our world describe God?',
      ],
      [
        'predation-problem',
        'Predation problem',
        'Should we stop wild animals from killing each other?',
      ],
      ['why-am-i-me', 'Why am I me?', 'Why am I me and not somebody else?'],
      [
        'invented-or-discovered',
        'Is mathematics invented or discovered?',
        'Is mathematics invented or discovered?',
      ],
      [
        'falling-tree',
        'If a tree falls in a forest and no one is around to hear it, does it make a sound?',
        'Does a falling tree make a sound if nobody hears it?',
      ],
    ]),
  },
  'Category:Philosophical_paradoxes': {
    subfield: '1211',
    word: 'philosophical paradox',
    entries: entries([
      [
        'newcombs-problem',
        "Newcomb's problem",
        'Should you take one box or two in Newcomb’s problem?',
        'A being that predicts choices very well has put a fortune in a closed box only if you will leave the open one. Is it right to take both?',
      ],
      [
        'omnipotence-paradox',
        'Omnipotence paradox',
        'Can an almighty being make a stone too heavy for it to lift?',
      ],
      [
        'mere-addition',
        'Mere addition paradox',
        'Is a huge population with lives barely worth living better than a small happy one?',
      ],
      [
        'new-riddle-of-induction',
        'New riddle of induction',
        'Which patterns of the past may we expect to go on?',
      ],
      ['dream-argument', 'Dream argument', 'How can you know that you are not dreaming?'],
      [
        'paradox-of-analysis',
        'Paradox of analysis',
        'How can the analysis of an idea be both right and informative?',
      ],
      [
        'paradox-of-hedonism',
        'Paradox of hedonism',
        'Do we find less pleasure when we look for it?',
      ],
      [
        'foreknowledge',
        'Argument from free will',
        'Can we be free if God already knows what we will do?',
      ],
    ]),
  },
  'Category:Compositions_with_a_spurious_or_doubtful_attribution': {
    subfield: '1210',
    word: 'spurious or doubtful attribution',
    entries: entries([
      [
        'handel-flute-sonatas',
        'Handel flute sonatas',
        'Did Handel write all the flute sonatas that have his name?',
      ],
      ['toy-symphony', 'Toy Symphony', 'Who composed the Toy Symphony?'],
      [
        'brahms-trio-in-a',
        'Piano Trio in A major (attributed to Brahms)',
        'Did Brahms write the Piano Trio in A major found in 1924?',
      ],
      [
        'tristis-est-anima-mea',
        'Tristis est anima mea (attributed to Kuhnau)',
        'Did Kuhnau write the motet “Tristis est anima mea”?',
      ],
      ['spanish-romance', 'Romance (guitar piece)', 'Who composed the Spanish Romance for guitar?'],
      [
        'trumpet-voluntary',
        "Prince of Denmark's March",
        'Did Purcell write the Trumpet Voluntary?',
        null,
        'No. It is by Jeremiah Clarke',
      ],
    ]),
  },
  'Category:Bach:_spurious_and_doubtful_works': {
    subfield: '1210',
    word: 'spurious or doubtful work',
    entries: entries([
      [
        'bwv-553-560',
        'Eight Short Preludes and Fugues',
        'Who composed the Eight Short Preludes and Fugues for organ?',
      ],
      [
        'bwv-131a',
        'Fugue in G minor, BWV 131a',
        'Did Bach turn a chorus of his own into the organ fugue BWV 131a?',
      ],
      [
        'bwv-142',
        'Uns ist ein Kind geboren, BWV 142',
        'Who composed the Christmas cantata “Uns ist ein Kind geboren”, once given to Bach?',
      ],
      [
        'bwv-217',
        'Gedenke, Herr, wie es uns gehet, BWV 217',
        'Who composed the cantata “Gedenke, Herr, wie es uns gehet”, once given to Bach?',
        null,
        'It is given to Johann Christoph Altnickol, a pupil of Bach who married his daughter',
      ],
      [
        'bwv-220',
        'Lobt ihn mit Herz und Munde, BWV 220',
        'Who composed the cantata “Lobt ihn mit Herz und Munde”, once given to Bach?',
      ],
      [
        'bwv-221',
        'Wer sucht die Pracht, wer wünscht den Glanz, BWV 221',
        'Who composed the cantata “Wer sucht die Pracht, wer wünscht den Glanz”, once given to Bach?',
      ],
      [
        'bwv-246',
        'St Luke Passion, BWV 246',
        'Who composed the St Luke Passion that was once given to Bach?',
      ],
      [
        'bwv-1070',
        'Orchestral Suite in G minor, BWV 1070',
        'Who composed the Orchestral Suite in G minor, once given to Bach?',
      ],
      [
        'bwv-anh-167',
        'Kyrie–Gloria Mass for double choir, BWV Anh. 167',
        'Who composed the mass for double choir that was once given to Bach?',
      ],
      [
        'minuet-in-g',
        'Minuets in G major and G minor',
        'Did Bach write the famous Minuet in G major?',
        null,
        'No. It is by Christian Petzold',
      ],
      [
        'bist-du-bei-mir',
        'Bist du bei mir',
        'Did Bach write the melody of “Bist du bei mir”?',
        null,
        'No. It is by Gottfried Heinrich Stölzel',
      ],
    ]),
  },
  'Category:Mozart:_spurious_and_doubtful_works': {
    subfield: '1210',
    word: 'spurious or doubtful work',
    entries: entries([
      [
        'mozart-violin-concerto-6',
        'Violin Concerto No. 6 (Mozart)',
        'Who composed the Violin Concerto No. 6 that has Mozart’s name?',
        null,
        'It is given to Johann Friedrich Eck',
      ],
      [
        'mozart-violin-concerto-7',
        'Violin Concerto No. 7 (Mozart)',
        'Did Mozart write the Violin Concerto No. 7?',
      ],
      [
        'sinfonia-concertante-four-winds',
        'Sinfonia Concertante for Four Winds',
        'Did Mozart write the Sinfonia Concertante for Four Winds?',
      ],
      [
        'mozart-symphony-2',
        'Symphony No. 2 (Mozart)',
        'Who composed the Symphony No. 2 that has Mozart’s name?',
      ],
      ['mozart-symphony-11', 'Symphony No. 11 (Mozart)', 'Did Mozart write the Symphony No. 11?'],
      [
        'mozart-k-75',
        'Symphony, K. 75 (Mozart)',
        'Did Mozart write the Symphony in F major, K. 75?',
      ],
      [
        'mozart-k-76',
        'Symphony, K. 76 (Mozart)',
        'Did Mozart write the Symphony in F major, K. 76?',
      ],
      [
        'mozart-k-81',
        'Symphony, K. 81 (Mozart)',
        'Was the Symphony in D major, K. 81, written by Mozart or by his father?',
      ],
      [
        'mozart-k-95',
        'Symphony, K. 95 (Mozart)',
        'Did Mozart write the Symphony in D major, K. 95?',
      ],
      [
        'mozart-k-96',
        'Symphony, K. 96 (Mozart)',
        'Did Mozart write the Symphony in C major, K. 96?',
      ],
      [
        'mozart-k-97',
        'Symphony, K. 97 (Mozart)',
        'Did Mozart write the Symphony in D major, K. 97?',
      ],
      [
        'austrian-anthem',
        'National anthem of Austria',
        'Who composed the melody of the Austrian national anthem?',
      ],
      [
        'mozart-symphony-37',
        'Symphony No. 37 (Mozart)',
        'Did Mozart write the Symphony No. 37?',
        null,
        'No, only its slow introduction. The rest is by Michael Haydn',
      ],
      [
        'mozarts-twelfth-mass',
        "Mozart's Twelfth Mass, K. Anh. 232",
        'Did Mozart write “Mozart’s Twelfth Mass”?',
        null,
        'No. It is mostly given to Wenzel Müller today',
      ],
      [
        'mozart-symphony-3',
        'Symphony No. 3 (Mozart)',
        'Did Mozart write the Symphony No. 3?',
        null,
        'No. He copied out a symphony by Carl Friedrich Abel',
      ],
    ]),
  },
  'Category:Haydn:_spurious_and_doubtful_works': {
    subfield: '1210',
    word: 'spurious or doubtful work',
    entries: entries([
      [
        'haydn-oboe-concerto',
        'Oboe Concerto (attributed to Haydn)',
        'Who composed the Oboe Concerto that has Haydn’s name?',
      ],
      [
        'haydn-opus-3',
        'String Quartets, Op. 3 (attributed to Haydn)',
        'Who composed the six string quartets known as Haydn’s Opus 3?',
      ],
    ]),
  },
  'Category:Musical_hoaxes': {
    subfield: '1210',
    word: 'musical hoax',
    entries: entries([
      [
        'albinoni-adagio',
        'Adagio in G minor',
        'Did Albinoni write the Adagio in G minor?',
        null,
        'No. It is by Remo Giazotto, who published it in 1958',
      ],
      [
        'caccini-ave-maria',
        'Ave Maria (Vavilov)',
        'Did Caccini write the “Ave Maria” that has his name?',
        null,
        'No. It is by Vladimir Vavilov, from around 1970',
      ],
      [
        'adelaide-concerto',
        'Adélaïde Concerto',
        'Did the young Mozart write the Adélaïde Concerto?',
        null,
        'No. It is by Marius Casadesus',
      ],
      [
        'casadesus-viola-concertos',
        'Henri Casadesus',
        'Did Handel and J. C. Bach write the viola concertos published by Henri Casadesus?',
        null,
        'No. Casadesus wrote them himself',
      ],
      [
        'michel-haydn-sonatas',
        'Winfried Michel',
        'Did Haydn write the six piano sonatas that turned up in 1993?',
        null,
        'No. They are by Winfried Michel',
      ],
      [
        'ovsianiko-kulikovsky',
        'Mykola Ovsianiko-Kulikovsky',
        'Did Mykola Ovsianiko-Kulikovsky write the symphony that has his name?',
        null,
        'No. It is by the violinist Mikhail Goldstein',
      ],
      [
        'piotr-zak',
        'Piotr Zak',
        'Was Piotr Zak, heard on the BBC in 1961, a real composer?',
        null,
        'No. Two people at the BBC made him up and hit things at random',
      ],
      [
        'zzxjoanw',
        'Zzxjoanw',
        'Is “zzxjoanw” a Māori word for a drum?',
        null,
        'No. It was a joke in a book of 1903',
      ],
    ]),
  },
  'Category:Religious_hoaxes': {
    subfield: '1212',
    word: 'religious hoax',
    entries: entries([
      [
        'gospel-of-barnabas',
        'Gospel of Barnabas',
        'Did the apostle Barnabas write the Gospel of Barnabas?',
        null,
        'No. It was written in the late Middle Ages',
      ],
      [
        'tomb-in-japan',
        'Kirisuto no Haka',
        'Is Jesus buried in a village in Japan?',
        null,
        'No. The claim was first made in 1935',
      ],
      [
        'letter-of-benan',
        'Letter of Benan',
        'Did an Egyptian doctor write a letter about meeting Jesus?',
        null,
        'No. Ernst Edler von der Planitz made up the Letter of Benan in 1910',
      ],
      [
        'maria-monk',
        'Maria Monk',
        'Was Maria Monk’s book about crimes in a Montreal convent true?',
        null,
        'No. Scholars call the book of 1836 a hoax',
      ],
      [
        'prophecy-of-the-popes',
        'Prophecy of the Popes',
        'Did Saint Malachy foresee every pope from 1143 on?',
        null,
        'No. The prophecy was made up shortly before it was printed in 1595',
      ],
      [
        'council-of-sinuessa',
        'Pseudo-Council of Sinuessa',
        'Did 300 bishops put a pope on trial at Sinuessa in 303?',
        null,
        'No. The records of the council were forged in the sixth century',
      ],
      [
        'salamander-letter',
        'Salamander letter',
        'Is the salamander letter about Joseph Smith genuine?',
        null,
        'No. Mark Hofmann forged it in the 1980s',
      ],
      [
        'taxil-hoax',
        'Taxil hoax',
        'Did the Freemasons have a secret order that took commands from demons?',
        null,
        'No. Léo Taxil said in 1897 that he had invented it',
      ],
      [
        'dybbuk-box',
        'Dybbuk box',
        'Was the dybbuk box, a wine cabinet, haunted by a spirit?',
        null,
        'No. Its seller said in 2021 that he had made up the story',
      ],
      [
        'highest-initiation',
        'Book of the Highest Initiation',
        'Did the first Fatimid caliph write the Book of the Highest Initiation?',
        null,
        'No. An opponent of the Ismailis wrote it to discredit them',
      ],
    ]),
  },
  'Category:Modern_pseudepigrapha': {
    subfield: '1212',
    word: 'modern pseudepigraphon',
    entries: entries([
      [
        'gospel-of-josephus',
        'Gospel of Josephus',
        'Did the historian Josephus write a gospel?',
        null,
        'No. Luigi Moccia wrote it in 1927 to promote his novel',
      ],
      [
        'gospel-of-the-holy-twelve',
        'The Gospel of the Holy Twelve',
        'Was a vegetarian gospel kept in the monasteries of Tibet?',
        null,
        'No. Gideon Ouseley published it from 1898 on, and nobody has ever produced the old manuscript',
      ],
      [
        'lost-chapter-of-acts',
        'Lost Chapter of the Acts of the Apostles',
        'Does the Bible’s book of Acts have a lost last chapter, with Paul in Britain?',
        null,
        'No. The text was made in London in 1871',
      ],
      [
        'sixth-and-seventh-books-of-moses',
        'Sixth and Seventh Books of Moses',
        'Did Moses write a sixth and a seventh book?',
        null,
        'No. They are a book of magic from the eighteenth or nineteenth century',
      ],
    ]),
  },
  'Category:Document_forgeries': {
    subfield: '1212',
    word: 'document forgery',
    entries: entries([
      [
        'donation-of-constantine',
        'Donation of Constantine',
        'Did the emperor Constantine give Rome and the West to the pope?',
        null,
        'No. The decree was forged, probably in the eighth century',
      ],
      [
        'letter-of-lentulus',
        'Letter of Lentulus',
        'Did a Roman official describe what Jesus looked like?',
        null,
        'No. The Letter of Lentulus is a forgery of the Middle Ages',
      ],
      [
        'archaic-mark',
        'Minuscule 2427',
        'Is the tiny manuscript called Archaic Mark a medieval copy of the Gospel of Mark?',
        null,
        'No. It was shown to be a forgery in 2006',
      ],
    ]),
  },
  'Category:Pseudepigraphy': {
    subfield: '1208',
    word: 'pseudepigraphy',
    entries: entries([
      [
        'paul-and-seneca',
        'Correspondence of Paul and Seneca',
        'Did Saint Paul and the philosopher Seneca write to each other?',
        null,
        'No. Somebody made up the letters, probably in the fourth century',
      ],
      [
        'jena-symphony',
        'Jena Symphony',
        'Did the young Beethoven write the Jena Symphony?',
        null,
        'No. It is by Friedrich Witt',
      ],
    ]),
  },
  'Category:Literary_forgeries': {
    subfield: '1208',
    word: 'literary forgery',
    entries: entries([
      [
        'ossian',
        'Ossian',
        'Did an ancient poet named Ossian write the poems published by James Macpherson?',
        null,
        'No. Macpherson wrote them himself, partly from old ballads',
      ],
      [
        'rowley-poems',
        'Thomas Chatterton',
        'Did a monk of the 15th century write the Rowley poems?',
        null,
        'No. Thomas Chatterton wrote them as a boy in the 1760s',
      ],
      [
        'vortigern',
        'Vortigern and Rowena',
        'Did Shakespeare write “Vortigern and Rowena”?',
        null,
        'No. William Henry Ireland did',
      ],
      [
        'hitler-diaries',
        'Hitler Diaries',
        'Are the Hitler Diaries real?',
        null,
        'No. Konrad Kujau wrote them in the early 1980s',
      ],
      [
        'mussolini-diaries',
        'Mussolini diaries',
        'Are the Mussolini diaries offered for sale since 1957 real?',
        null,
        'No. They are forgeries',
      ],
      [
        'dvur-kralove',
        'Manuscripts of Dvůr Králové and Zelená Hora',
        'Are the Czech manuscripts of Dvůr Králové and Zelená Hora medieval?',
        null,
        'No. They were made in the early 19th century',
      ],
      [
        'ern-malley',
        'Ern Malley hoax',
        'Was Ern Malley a real poet?',
        null,
        'No. James McAuley and Harold Stewart made him up in 1943',
      ],
      [
        'oera-linda',
        'Oera Linda Book',
        'Is the Oera Linda Book an ancient Frisian chronicle?',
        null,
        'No. It was made in the 19th century',
      ],
      [
        'walam-olum',
        'Walam Olum',
        'Is the Walam Olum an old record of the Lenape people?',
        null,
        'No. Constantine Rafinesque made it up in the 1830s',
      ],
      [
        'protocols-of-zion',
        'The Protocols of the Elders of Zion',
        'Are the Protocols of the Elders of Zion the record of a real meeting?',
        null,
        'No. They are a forgery against Jews, copied in large part from a satire of 1864',
      ],
      [
        'ching-shan-diary',
        'Diary of His Excellency Ching Shan',
        'Is the diary of the Chinese official Ching Shan real?',
        null,
        'No. It is a forgery',
      ],
      [
        'li-hung-chang-memoirs',
        'The Memoirs of Li Hung Chang',
        'Did the statesman Li Hung Chang write the memoirs published in 1913?',
        null,
        'No. William Francis Mannix did',
      ],
      [
        'chronicles-of-eri',
        'Chronicles of Eri',
        'Are the Chronicles of Eri an ancient history of Ireland?',
        null,
        'No. Roger O’Connor made them up in 1822',
      ],
      [
        'songs-of-bilitis',
        'The Songs of Bilitis',
        'Did an ancient Greek woman write the Songs of Bilitis?',
        null,
        'No. Pierre Louÿs did, in 1894',
      ],
      [
        'la-guzla',
        'La Guzla',
        'Is “La Guzla” a book of real Balkan folk poems?',
        null,
        'No. Prosper Mérimée wrote it',
      ],
      [
        'english-mercurie',
        'The English Mercurie',
        'Was the English Mercurie of 1588 the first English newspaper?',
        null,
        'No. It was made up in the 18th century',
      ],
      [
        'franklin-prophecy',
        'Franklin Prophecy',
        'Did Benjamin Franklin give the speech against Jews known as the Franklin Prophecy?',
        null,
        'No. It first appeared in 1934',
      ],
      [
        'willie-lynch',
        'William Lynch speech',
        'Did a slave owner named William Lynch give a speech in 1712 on how to control slaves?',
        null,
        'No. The speech was written in the late 20th century',
      ],
      [
        'dulles-plan',
        "Dulles' Plan",
        'Did Allen Dulles write a plan to corrupt the Soviet people?',
        null,
        'No. The text goes back to a Soviet novel',
      ],
      [
        'hempher-memoirs',
        'Memoirs of Mr. Hempher, The British Spy to the Middle East',
        'Are the memoirs of the British spy Hempher real?',
        null,
        'No. No such spy is known, and the book is a forgery',
      ],
      [
        'vestiarium-scoticum',
        'Vestiarium Scoticum',
        'Does the Vestiarium Scoticum show real old Scottish tartans?',
        null,
        'No. It is a forgery of the 19th century',
      ],
      [
        'code-of-kalantiaw',
        'Code of Kalantiaw',
        'Did Datu Kalantiaw of the Philippines write a code of laws in 1433?',
        null,
        'No. Jose E. Marco made it up in the early 20th century',
      ],
      [
        'description-of-britain',
        'The Description of Britain',
        'Did a monk of the 15th century write “The Description of Britain”?',
        null,
        'No. Charles Bertram did, in the 18th century',
      ],
      [
        'jacob-ilive-jasher',
        'Book of Jasher (Jacob Ilive)',
        'Is the Book of Jasher published in 1750 the lost book that the Bible names?',
        null,
        'No. It is a forgery, printed by Jacob Ilive',
      ],
      [
        'archko-volume',
        'The Archko Volume',
        'Does the Archko Volume hold real reports from the time of Jesus?',
        null,
        'No. William Dennes Mahan made them up in the 19th century',
      ],
      [
        'polly-baker',
        'The Speech of Polly Baker',
        'Did Polly Baker give the speech printed in 1747?',
        null,
        'No. Benjamin Franklin made her up',
      ],
      [
        'iron-mountain',
        'The Report from Iron Mountain',
        'Did a secret panel of the US government write the Report from Iron Mountain?',
        null,
        'No. Leonard Lewin wrote it as a satire',
      ],
      [
        'go-ask-alice',
        'Go Ask Alice',
        'Is “Go Ask Alice” the diary of a real girl?',
        null,
        'No. It is given to Beatrice Sparks',
      ],
      [
        'spectra',
        'Spectra (poetry collection)',
        'Were the Spectra poets of 1916 a real group?',
        null,
        'No. Two poets made them up as a joke',
      ],
      [
        'satyricon-supplements',
        'Supplements to the Satyricon',
        'Are the missing parts of the Satyricon, published in the 1690s, real?',
        null,
        'No. François Nodot wrote them',
      ],
      [
        'third-eye',
        'The Third Eye (Rampa book)',
        'Did a Tibetan monk write “The Third Eye”?',
        null,
        'No. Cyril Hoskin, from England, did',
      ],
      [
        'letter-to-anti-zionist',
        'Letter to an Anti-Zionist Friend',
        'Did Martin Luther King Jr. write the “Letter to an Anti-Zionist Friend”?',
        null,
        'No. It is a hoax',
      ],
      [
        'papalagi',
        'The Papalagi',
        'Did a Samoan chief give the speeches in “The Papalagi”?',
        null,
        'No. Erich Scheurmann wrote them',
      ],
      [
        'clotilde-de-surville',
        'Clotilde de Surville',
        'Did Clotilde de Surville, of the 15th century, write the poems that have her name?',
        null,
        'No. They were written around 1800',
      ],
    ]),
  },
  'Category:Sculpture_forgeries': {
    subfield: '1213',
    word: 'sculpture forgery',
    entries: entries([
      [
        'amarna-princess',
        'Amarna Princess',
        'Is the Amarna Princess an ancient Egyptian statue?',
        null,
        'No. Shaun Greenhalgh made it in England',
      ],
      [
        'gauguin-faun',
        'The Faun',
        'Did Gauguin make the ceramic Faun once shown in Chicago?',
        null,
        'No. Shaun Greenhalgh made it',
      ],
    ]),
  },
  'Category:Painting_forgeries': {
    subfield: '1213',
    word: 'painting forgery',
    entries: entries([
      [
        'flower-portrait',
        'Flower portrait',
        'Was the Flower portrait of Shakespeare painted in his lifetime?',
        null,
        'No. It dates from the 19th century',
      ],
      [
        'smiling-girl',
        'Smiling Girl',
        'Did Vermeer paint the Smiling Girl in Washington?',
        null,
        'No. It is a forgery of the 20th century',
      ],
    ]),
  },
  'Category:Art_forgeries': {
    subfield: '1213',
    word: 'art forgery',
    entries: entries([
      [
        'benivieni-bust',
        'Bust of Girolamo Benivieni',
        'Is the bust of Girolamo Benivieni a work of the Renaissance?',
        null,
        'No. Giovanni Bastianini made it in the 19th century',
      ],
      [
        'poniatowski-gems',
        'Poniatowski gems',
        'Are the engraved gems of Prince Poniatowski ancient?',
        null,
        'Most are not. They were made for him in the early 19th century',
      ],
      [
        'rospigliosi-cup',
        'Rospigliosi Cup',
        'Did Cellini make the Rospigliosi Cup?',
        null,
        'No. It is given to Reinhold Vasters, a goldsmith of the 19th century',
      ],
    ]),
  },
  'Category:Lost_operas': {
    subfield: '1210',
    word: 'lost opera',
    entries: entries([
      [
        'monteverdi-arianna',
        "L'Arianna",
        'Does the music of Monteverdi’s opera “L’Arianna” survive?',
        'Only the lament of Ariadne is known. Is there a copy of the rest?',
      ],
      [
        'dafne',
        'Dafne',
        'Does the music of “Dafne”, the first opera, survive?',
        'Only a few pieces are known. Is there a copy of the rest?',
      ],
      ['schutz-dafne', 'Dafne (Opitz-Schütz)', 'Does the music of “Dafne” by Schütz survive?'],
      ['handel-daphne', 'Daphne (Handel)', 'Does the music of Handel’s opera “Daphne” survive?'],
      [
        'thespis',
        'Thespis (opera)',
        'Does the lost music of “Thespis”, the first work of Gilbert and Sullivan, survive?',
      ],
      [
        'guest-of-honor',
        'A Guest of Honor (opera)',
        'Does the music of Scott Joplin’s opera “A Guest of Honor” survive?',
      ],
      [
        'krumme-teufel',
        'Der krumme Teufel',
        'Does the music of Haydn’s first opera, “Der krumme Teufel”, survive?',
      ],
      [
        'rapimento-di-cefalo',
        'Il rapimento di Cefalo',
        'Does the music of Caccini’s opera “Il rapimento di Cefalo” survive?',
        'Only a small part is known. Is there a copy of the rest?',
      ],
      ['rameau-linus', 'Linus (opera)', 'Does the lost music of Rameau’s opera “Linus” survive?'],
      [
        'rameau-samson',
        'Samson (opera)',
        'Does the music of “Samson” by Rameau and Voltaire survive?',
      ],
    ]),
  },
  'Category:Lost_musical_works': {
    subfield: '1210',
    word: 'lost musical work',
    entries: entries([
      [
        'mozart-trumpet-concerto',
        'Trumpet Concerto (Mozart)',
        'Does the trumpet concerto that Mozart wrote as a boy survive?',
      ],
      [
        'villa-lobos-symphony-5',
        'Symphony No. 5 (Villa-Lobos)',
        'Does the Symphony No. 5 of Villa-Lobos survive?',
      ],
    ]),
  },
  'Category:Rediscovered_musical_works': {
    subfield: '1210',
    word: 'rediscovered musical work',
    entries: entries([
      [
        'haydn-cello-concerto-1',
        'Cello Concerto No. 1 (Haydn)',
        'Does Haydn’s Cello Concerto No. 1 survive?',
        null,
        'Yes. A copy was found in Prague in 1961',
      ],
      [
        'berlioz-messe',
        'Messe solennelle (Berlioz)',
        'Does the mass that Berlioz said he had burned survive?',
        null,
        'Yes. It was found in Antwerp in 1991',
      ],
      [
        'stravinsky-funeral-song',
        'Funeral Song',
        'Does the Funeral Song that Stravinsky wrote for Rimsky-Korsakov survive?',
        null,
        'Yes. It was found in Saint Petersburg in 2015',
      ],
      [
        'bwv-1127',
        "Alles mit Gott und nichts ohn' ihn, BWV 1127",
        'Did Bach leave an aria that nobody knew of?',
        null,
        'Yes. “Alles mit Gott” was found in Weimar in 2005',
      ],
      [
        'ofelia-cantata',
        'Per la ricuperata salute di Ofelia',
        'Does the cantata that Mozart and Salieri wrote together survive?',
        null,
        'Yes. It was found in Prague in 2015',
      ],
      [
        'vivaldi-gran-mogol',
        'Il gran mogol',
        'Does Vivaldi’s flute concerto “Il gran mogol” survive?',
        null,
        'Yes. It was found in Edinburgh in 2010',
      ],
      [
        'striggio-mass',
        'Missa sopra Ecco sì beato giorno',
        'Does Striggio’s mass for forty and sixty voices survive?',
        null,
        'Yes. It was found in Paris in 2005',
      ],
      [
        'easter-sonata',
        'Easter Sonata',
        'Did Felix Mendelssohn write the Easter Sonata?',
        null,
        'No. It is by his sister Fanny',
      ],
    ]),
  },
  'Category:Lost_paintings': {
    subfield: '1213',
    word: 'lost painting',
    entries: entries([
      [
        'battle-of-anghiari',
        'The Battle of Anghiari (Leonardo)',
        'Is any of Leonardo’s Battle of Anghiari left?',
        'The unfinished mural in Florence was painted over around 1560. Is it still there under the later one?',
      ],
      [
        'leonardo-leda',
        'Leda and the Swan (Leonardo)',
        'What became of Leonardo’s Leda and the Swan?',
      ],
      ['leonardo-medusa', 'Medusa (Leonardo)', 'What became of Leonardo’s Medusa?'],
      [
        'michelangelo-leda',
        'Leda and the Swan (Michelangelo)',
        'What became of Michelangelo’s Leda and the Swan?',
      ],
      [
        'raphael-young-man',
        'Portrait of a Young Man (Raphael)',
        'Where is Raphael’s Portrait of a Young Man?',
        'What became of the painting that was looted in Poland during the Second World War?',
      ],
      [
        'van-eyck-isabella',
        'Portrait of Isabella of Portugal (van Eyck)',
        'What became of van Eyck’s portrait of Isabella of Portugal?',
      ],
      [
        'van-eyck-woman-bathing',
        'Woman Bathing (van Eyck)',
        'What became of van Eyck’s Woman Bathing?',
      ],
      [
        'azuchi-screens',
        'Azuchi Screens',
        'Where are the Azuchi Screens?',
        'What became of the painted screens of Azuchi Castle that a Japanese embassy gave to the pope in 1585?',
      ],
      [
        'tower-of-blue-horses',
        'The Tower of Blue Horses',
        'Where is Franz Marc’s Tower of Blue Horses?',
        'What became of the painting, which was last seen around the end of the Second World War?',
      ],
      ['dix-trench', 'The Trench (Dix)', 'What became of The Trench by Otto Dix?'],
      [
        'wounded-table',
        'The Wounded Table',
        'Where is Frida Kahlo’s The Wounded Table?',
        'What became of the painting that was last shown in Warsaw in 1955?',
      ],
      [
        'dormeuse-de-naples',
        'La Dormeuse de Naples (painting)',
        'What became of La Dormeuse de Naples by Ingres?',
      ],
    ]),
  },
  'Category:Lost_books': {
    subfield: '1208',
    word: 'lost book',
    entries: entries([
      [
        'isle-of-the-cross',
        'Isle of the Cross',
        'Does a copy of Melville’s “Isle of the Cross” survive?',
      ],
      [
        'inventio-fortunata',
        'Inventio Fortunata',
        'Does a copy of the “Inventio Fortunata” survive?',
        'The book told of a journey to the far north in the 14th century. Is there a copy?',
      ],
      ['sibylline-books', 'Sibylline Books', 'What did the Sibylline Books of ancient Rome say?'],
      [
        'wars-of-the-lord',
        'Book of the Wars of the Lord',
        'What was the Book of the Wars of the Lord, which the Bible quotes?',
      ],
      [
        'biblical-jasher',
        'Book of Jasher (biblical book)',
        'What was the Book of Jasher that the Bible names?',
      ],
      [
        'pinakes',
        'Pinakes',
        'Does any copy of the Pinakes, the catalog of the Library of Alexandria, survive?',
      ],
      ['dacica', 'Dacica', 'Does a copy of the Emperor Trajan’s book on his Dacian war survive?'],
      [
        'de-arte-aleae',
        'De arte aleae',
        'Does a copy of the book on dice by the Emperor Claudius survive?',
      ],
      [
        'chrysippus-on-passions',
        'On Passions',
        'Does a copy of “On Passions” by the Stoic Chrysippus survive?',
      ],
      ['book-of-elchasai', 'Book of Elchasai', 'Does a copy of the Book of Elchasai survive?'],
      [
        'poor-man-and-the-lady',
        'The Poor Man and the Lady',
        'Does Thomas Hardy’s first novel, “The Poor Man and the Lady”, survive?',
      ],
      [
        'massaliote-periplus',
        'Massaliote Periplus',
        'Was there an ancient sailing guide from Marseille, the Massaliote Periplus?',
      ],
      [
        'byrons-memoirs',
        "Byron's Memoirs",
        'Does any copy of the memoirs of Lord Byron survive?',
        'Friends burned the manuscript in London in 1824. Had anybody copied it?',
      ],
    ]),
  },
};
