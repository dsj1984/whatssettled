/**
 * What we take from each page, with the questions in our words. Ships are read from the list as
 * they stand. For everything else only the names here get a page: a new entry waits until somebody
 * words it, one that is dropped loses its position, and nothing breaks until then.
 */
export const SHIPS = 'List_of_missing_ships';
export const TREASURES = 'List_of_missing_treasures';

interface Entry {
  /** The name of the entry on its page. */
  readonly find: string;
  readonly title: string;
  /** Null when the title says enough. */
  readonly question: string | null;
}

type Row = readonly [id: string, find: string, title: string, question: string | null];

const entries = (rows: readonly Row[]): Readonly<Record<string, Entry>> =>
  Object.fromEntries(rows.map(([id, find, title, question]) => [id, { find, title, question }]));

/**
 * Only those that the list calls confirmed, because nobody can find a treasure that never was.
 * Thefts since 1977 are left out, and so are the Amber Room, which has a page from another list,
 * and the Romanian Treasure, whose place is known.
 */
export const TREASURE_QUESTIONS = entries([
  [
    'temple-menorah',
    'Menorah',
    'Where is the menorah of the Second Temple?',
    'What became of the golden lampstand that Roman soldiers took from Jerusalem?',
  ],
  [
    'heirloom-seal',
    'Heirloom Seal of the Realm',
    'Where is the Heirloom Seal of the Realm?',
    'What became of the jade seal that Chinese emperors handed down until about 960?',
  ],
  [
    'dhammazedi-bell',
    'Great Bell of Dhammazedi',
    'Where is the Great Bell of Dhammazedi?',
    'Where in the rivers near Yangon lies the giant bell that sank in 1608?',
  ],
  [
    'three-brothers',
    'The Three Brothers',
    'Where is the jewel called the Three Brothers?',
    'What became of a jewel of the English crown that was last seen around 1645?',
  ],
  [
    'sceptre-of-dagobert',
    'Sceptre of Dagobert',
    'Where is the Sceptre of Dagobert?',
    'What became of the oldest piece of the French royal treasure, stolen in 1795?',
  ],
  [
    'twin-sisters',
    'Twin Sisters',
    'Where are the Twin Sisters, two cannons of the Texas Revolution?',
    null,
  ],
  [
    'irish-crown-jewels',
    'Crown Jewels of Ireland',
    'Where are the Irish Crown Jewels?',
    'Who took the jewels from Dublin Castle in 1907, and what became of them?',
  ],
  [
    'faberge-eggs',
    'Lost Imperial Fabergé eggs',
    'Where are the lost Imperial Fabergé eggs?',
    'What became of the Easter eggs of the Russian tsars that are still missing?',
  ],
  [
    'just-judges',
    'The Just Judges',
    'Where is The Just Judges, the stolen panel of the Ghent Altarpiece?',
    'What became of the panel that was stolen from a church in Ghent in 1934?',
  ],
  [
    'royal-casket',
    'Royal Casket',
    'Where are the lost contents of the Polish Royal Casket?',
    'What became of the keepsakes of Polish kings that were looted in 1939?',
  ],
  [
    'sword-of-islam',
    'Sword of Islam',
    'Where is Mussolini’s Sword of Islam?',
    'What became of the ceremonial sword that disappeared in 1943?',
  ],
  [
    'peking-man',
    'Peking Man',
    'Where are the lost bones of Peking Man?',
    'What became of the fossils of early humans that disappeared from China in 1941?',
  ],
  [
    'honjo-masamune',
    'Honjō Masamune',
    'Where is the Honjō Masamune?',
    'What became of the famous Japanese sword that was handed over in 1945?',
  ],
  [
    'nelsons-chelengk',
    'Nelson',
    'Where is Nelson’s Chelengk?',
    'What became of the diamond hat jewel of Admiral Nelson, stolen in 1951?',
  ],
  [
    'tuckers-cross',
    'Tucker',
    'Where is Tucker’s Cross?',
    'What became of the gold and emerald cross from a shipwreck near Bermuda?',
  ],
]);

interface Category {
  readonly subfield: string;
  readonly value: 'stated_open' | 'solved_unspecified';
  /** What its place on the page says about an entry. */
  readonly word: string;
  readonly answer?: string;
  readonly entries: Readonly<Record<string, Entry>>;
}

export const QUESTIONS: Readonly<Record<string, Category>> = {
  'Category:Works_of_uncertain_authorship': {
    subfield: 'own:authorship',
    value: 'stated_open',
    word: 'work of uncertain authorship',
    entries: entries([
      [
        'gospel-of-mark-author',
        'Gospel of Mark',
        'Who wrote the Gospel of Mark?',
        'Its text does not name an author. Who wrote it?',
      ],
      [
        'gospel-of-matthew-author',
        'Gospel of Matthew',
        'Who wrote the Gospel of Matthew?',
        'Its text does not name an author. Who wrote it?',
      ],
      [
        'gospel-of-luke-author',
        'Gospel of Luke',
        'Who wrote the Gospel of Luke?',
        'Its text does not name an author. Who wrote it?',
      ],
      [
        'gospel-of-john-author',
        'Gospel of John',
        'Who wrote the Gospel of John?',
        'Its text does not name an author. Who wrote it, and was it one person?',
      ],
      [
        'rhesus-author',
        'Rhesus (play)',
        'Did Euripides write the play Rhesus?',
        'Is this Greek tragedy by Euripides, or by a later poet?',
      ],
      [
        'appendix-vergiliana-author',
        'Appendix Vergiliana',
        'Did Virgil write the poems of the Appendix Vergiliana?',
        null,
      ],
      [
        'batrachomyomachia-author',
        'Batrachomyomachia',
        'Who wrote the Battle of the Frogs and Mice?',
        'Who wrote this Greek comic poem, which was once given to Homer?',
      ],
      [
        'little-iliad-author',
        'Little Iliad',
        'Who wrote the Little Iliad?',
        'Who wrote this lost Greek poem about the end of the Trojan War?',
      ],
      [
        'epigoni-author',
        'Epigoni (epic)',
        'Who wrote the Greek epic Epigoni?',
        'Who wrote this lost poem about the war against Thebes?',
      ],
      [
        'hellenica-oxyrhynchia-author',
        'Hellenica Oxyrhynchia',
        'Who wrote the Hellenica Oxyrhynchia?',
        'Which historian wrote the account of Greece that was found on papyrus in Egypt?',
      ],
      [
        'pervigilium-veneris-author',
        'Pervigilium Veneris',
        'Who wrote the Pervigilium Veneris?',
        'Who wrote this Latin poem about spring, and when?',
      ],
      [
        'garland-of-sulpicia-author',
        'Garland of Sulpicia',
        'Who wrote the Garland of Sulpicia?',
        'Who wrote these Latin love poems about the poet Sulpicia?',
      ],
      [
        'panegyricus-messallae-author',
        'Panegyricus Messallae',
        'Who wrote the Panegyricus Messallae?',
        'Who wrote this Latin poem in praise of a Roman general?',
      ],
      [
        'double-heroides-author',
        'Double Heroides',
        'Did Ovid write the Double Heroides?',
        'Are these six verse letters between lovers by Ovid?',
      ],
      [
        'yoga-sutras-author',
        'Yoga Sutras of Patanjali',
        'Who wrote the Yoga Sutras, and when?',
        'Was the Patanjali of this Sanskrit work the grammarian of the same name?',
      ],
      [
        'nabataean-agriculture-author',
        'The Nabataean Agriculture',
        'Who wrote The Nabataean Agriculture?',
        'Is this Arabic book on farming a translation of an older work, as it says?',
      ],
      [
        'christ-and-satan-author',
        'Christ and Satan',
        'Who wrote the Old English poem Christ and Satan?',
        null,
      ],
      [
        'pangur-ban-author',
        'Pangur Bán',
        'Who wrote Pangur Bán, the Irish poem about a cat?',
        null,
      ],
      [
        'chronicon-ex-chronicis-author',
        'Chronicon ex chronicis',
        'Who wrote the Chronicon ex chronicis?',
        'Which monk of Worcester wrote this medieval history of the world?',
      ],
      [
        'victimae-paschali-laudes-author',
        'Victimae paschali laudes',
        'Who wrote the Easter hymn Victimae paschali laudes?',
        null,
      ],
      [
        'dies-irae-author',
        'Dies irae',
        'Who wrote the Dies irae?',
        'Who wrote the Latin poem about the last judgment that became part of the funeral mass?',
      ],
      [
        'speculum-astronomiae-author',
        'Speculum Astronomiae',
        'Did Albertus Magnus write the Speculum Astronomiae?',
        'Who wrote this medieval defense of the study of the stars?',
      ],
      [
        'sumer-is-icumen-in-author',
        'Sumer is icumen in',
        'Who composed Sumer is icumen in?',
        'Who wrote this English song of the 13th century for several voices?',
      ],
      [
        'lancelot-grail-author',
        'Lancelot-Grail Cycle',
        'Who wrote the Lancelot-Grail Cycle?',
        'Who wrote these French stories of King Arthur in the 13th century?',
      ],
      [
        'dame-ragnelle-author',
        'The Wedding of Sir Gawain and Dame Ragnelle',
        'Who wrote The Wedding of Sir Gawain and Dame Ragnelle?',
        null,
      ],
      [
        'book-of-abramelin-author',
        'The Book of Abramelin',
        'Who wrote The Book of Abramelin?',
        'Who wrote this book of magic, which says it is by a Jew named Abraham of Worms?',
      ],
      [
        'journey-to-the-west-author',
        'Journey to the West',
        'Who wrote Journey to the West?',
        'Did Wu Cheng’en write this classic Chinese novel of the 16th century?',
      ],
      [
        'grim-the-collier-author',
        'Grim the Collier of Croydon',
        'Who wrote the play Grim the Collier of Croydon?',
        null,
      ],
      [
        'finson-or-caravaggio-judith',
        'Judith Beheading Holofernes (Finson or Caravaggio)',
        'Did Caravaggio paint the Judith found in Toulouse?',
        'Is this painting of Judith and Holofernes by Caravaggio, or by Louis Finson?',
      ],
      ['polish-rider-author', 'The Polish Rider', 'Did Rembrandt paint The Polish Rider?', null],
      [
        'de-doctrina-christiana-author',
        'De Doctrina Christiana (Milton)',
        'Did John Milton write De Doctrina Christiana?',
        'Is this Latin work on religion, found in 1823, by Milton?',
      ],
      [
        'killing-no-murder-author',
        'Killing No Murder',
        'Who wrote Killing No Murder?',
        'Who wrote the pamphlet of 1657 that called for the death of Oliver Cromwell?',
      ],
      [
        'portuguese-nun-author',
        'Letters of a Portuguese Nun',
        'Who wrote the Letters of a Portuguese Nun?',
        'Are these love letters of 1669 by a real nun, or by a French writer?',
      ],
      [
        'turkish-spy-author',
        'Letters Writ by a Turkish Spy',
        'Who wrote the Letters Writ by a Turkish Spy?',
        'Who wrote the later volumes of this work of the 17th century?',
      ],
      [
        'love-letters-nobleman-author',
        'Love-Letters Between a Nobleman and His Sister',
        'Did Aphra Behn write Love-Letters Between a Nobleman and His Sister?',
        null,
      ],
      [
        'sodom-play-author',
        'Sodom, or the Quintessence of Debauchery',
        'Did the Earl of Rochester write the play Sodom?',
        'Who wrote this obscene English play of the 17th century?',
      ],
      [
        'cockers-arithmetick-author',
        "Cocker's Arithmetick",
        'Did Edward Cocker write Cocker’s Arithmetick?',
        'Is this English schoolbook of 1677 by Cocker, or by its publisher?',
      ],
      [
        'abstract-of-treatise-author',
        'A Treatise of Human Nature (Abstract)',
        'Did David Hume write the abstract of his own Treatise?',
        'Who wrote the unsigned summary of A Treatise of Human Nature in 1740?',
      ],
      [
        'goody-two-shoes-author',
        'The History of Little Goody Two-Shoes',
        'Who wrote The History of Little Goody Two-Shoes?',
        'Who wrote this English story for children of 1765?',
      ],
      [
        'federalist-50-author',
        'Federalist No. 50',
        'Did Hamilton or Madison write Federalist No. 50?',
        null,
      ],
      [
        'german-idealism-program-author',
        'The Oldest Systematic Program of German Idealism',
        'Who wrote the Oldest Systematic Program of German Idealism?',
        'Was this page of about 1797 by Hegel, Schelling or Hölderlin?',
      ],
      [
        'visit-from-st-nicholas-author',
        'A Visit from St. Nicholas',
        'Who wrote A Visit from St. Nicholas?',
        'Was “’Twas the night before Christmas” by Clement Clarke Moore or Henry Livingston?',
      ],
      [
        'don-leon-author',
        'Don Leon',
        'Who wrote the poem Don Leon?',
        'Who wrote this poem of the 19th century, which says it is by Lord Byron?',
      ],
      [
        'capitoline-wolf-date',
        'Capitoline Wolf',
        'How old is the Capitoline Wolf?',
        'Is the famous bronze in Rome Etruscan, or was it cast in the Middle Ages?',
      ],
    ]),
  },
  'Category:Authorship_debates': {
    subfield: 'own:authorship',
    value: 'stated_open',
    word: 'authorship debate',
    entries: entries([
      [
        'homeric-question',
        'Homeric Question',
        'Who wrote the Iliad and the Odyssey?',
        'Did one poet named Homer make both poems, or did many?',
      ],
      [
        'abelard-heloise-letters',
        'Letters of Abelard and Heloise',
        'Did Abelard and Heloise write their famous letters?',
        null,
      ],
      [
        'moliere-authorship',
        'Molière authorship question',
        'Did Molière write his own plays?',
        'Are some plays of Molière really the work of Pierre Corneille?',
      ],
      [
        'bixby-letter',
        'Bixby letter',
        'Did Abraham Lincoln write the Bixby letter?',
        'Did Lincoln write the letter of 1864 to a grieving mother, or did his secretary?',
      ],
    ]),
  },
  'Category:Archaeological_controversies': {
    subfield: 'own:doubtful-finds',
    value: 'stated_open',
    word: 'archaeological controversy',
    entries: entries([
      [
        'cao-cao-tomb',
        'Cao Cao Mausoleum',
        'Is the tomb found near Anyang that of Cao Cao?',
        'Was the Chinese warlord Cao Cao buried in the tomb found in Xigaoxue village?',
      ],
      [
        'divje-babe-flute',
        'Divje Babe flute',
        'Is the Divje Babe flute a flute?',
        'Did Neanderthals make the holes in this bear bone from Slovenia, or did an animal?',
      ],
      [
        'mount-ebal-tablet',
        'Mount Ebal lead object',
        'Is there writing on the lead tablet from Mount Ebal?',
        null,
      ],
      [
        'gwion-gwion-date',
        'Gwion Gwion rock paintings',
        'How old are the Gwion Gwion rock paintings?',
        'When were these figures painted in the northwest of Australia?',
      ],
    ]),
  },
  'Category:Archaeological_forgeries': {
    subfield: 'own:doubtful-finds',
    value: 'solved_unspecified',
    word: 'archaeological forgery',
    answer: 'No, it is a forgery or a hoax',
    entries: entries([
      ['piltdown-man', 'Piltdown Man', 'Is Piltdown Man an early human?', null],
      ['cardiff-giant', 'Cardiff Giant', 'Is the Cardiff Giant a man turned to stone?', null],
      ['solid-muldoon', 'Solid Muldoon', 'Is the Solid Muldoon a man turned to stone?', null],
      [
        'calaveras-skull',
        'Calaveras Skull',
        'Did the Calaveras Skull belong to a very early American?',
        null,
      ],
      [
        'drakes-plate',
        "Drake's Plate of Brass",
        'Did Francis Drake leave the Plate of Brass in California?',
        null,
      ],
      [
        'etruscan-warriors',
        'Etruscan terracotta warriors',
        'Are the three terracotta warriors of New York Etruscan?',
        'Are the statues that the Metropolitan Museum bought around 1920 ancient?',
      ],
      [
        'tiara-of-saitaferne',
        'Tiara of Saitaferne',
        'Is the Tiara of Saitaferne ancient?',
        'Is the golden crown that the Louvre bought in 1896 Greek work of about 200 BC?',
      ],
      [
        'michigan-relics',
        'Michigan relics',
        'Are the Michigan relics ancient?',
        'Did people from the Near East leave these tablets in Michigan?',
      ],
      [
        'kinderhook-plates',
        'Kinderhook plates',
        'Are the Kinderhook plates ancient?',
        'Are the six brass plates found in Illinois in 1843 ancient?',
      ],
      [
        'davenport-tablets',
        'Davenport Tablets',
        'Are the Davenport Tablets ancient?',
        'Are the slates found in a mound in Iowa in 1877 ancient?',
      ],
      [
        'beringers-stones',
        "Beringer's Lying Stones",
        'Are Beringer’s stones real fossils?',
        'Are the carved stones that a professor collected in 1725 fossils?',
      ],
      [
        'persian-princess',
        'Persian Princess',
        'Is the mummy called the Persian Princess ancient?',
        null,
      ],
      [
        'gospel-of-jesus-wife',
        "Gospel of Jesus' Wife",
        'Is the papyrus called the Gospel of Jesus’ Wife ancient?',
        null,
      ],
      [
        'japanese-paleolithic',
        'Japanese Paleolithic hoax',
        'Are Shinichi Fujimura’s Stone Age finds in Japan real?',
        null,
      ],
      [
        'crystal-skulls',
        'Crystal skull',
        'Are the crystal skulls ancient?',
        'Did ancient peoples of Mexico carve these skulls of quartz?',
      ],
      ['venus-de-brizet', 'Venus de Brizet', 'Is the Venus de Brizet ancient?', null],
      [
        'prillwitz-idols',
        'Prillwitz idols',
        'Are the Prillwitz idols ancient?',
        'Are these bronze figures from Germany gods of the early Slavs?',
      ],
      [
        'sherborne-bone',
        'Sherborne bone',
        'Is the horse on the Sherborne bone from the Stone Age?',
        null,
      ],
      ['book-of-veles', 'Book of Veles', 'Is the Book of Veles an ancient Slavic text?', null],
      [
        'shadwell-forgeries',
        'Shadwell forgeries',
        'Are the lead badges found at Shadwell medieval?',
        null,
      ],
      [
        'acambaro-figures',
        'Acámbaro figures',
        'Are the Acámbaro figures ancient?',
        'Do these clay figures show that people in Mexico once saw dinosaurs?',
      ],
      ['ica-stones', 'Ica stones', 'Are the carvings on the Ica stones ancient?', null],
      [
        'sacromonte-lead-books',
        'Lead Books of Sacromonte',
        'Are the Lead Books of Sacromonte from the first Christians?',
        null,
      ],
      [
        'beardmore-relics',
        'Beardmore Relics',
        'Did Vikings leave the Beardmore Relics in Canada?',
        null,
      ],
      [
        'zubialde-cave',
        'Cave of Zubialde',
        'Are the paintings in the cave of Zubialde from the Stone Age?',
        null,
      ],
    ]),
  },
};

/** What others say about a question on these lists, checked on 2026-12-26. */
export const MORE_FACTS: Readonly<
  Record<string, readonly { readonly name: string; readonly value: string; readonly url: string }[]>
> = {
  'polish-rider-author': [
    {
      name: 'What its museum says',
      value: 'By Rembrandt, about 1655 (The Frick Collection)',
      url: 'https://collections.frick.org/objects/239/the-polish-rider',
    },
    {
      name: 'Studies of the painting',
      value: 'The Rembrandt Database has photographs, reports and a list of books and papers',
      url: 'https://rembrandtdatabase.org/in-focus/46-the-frick-collection-adds-five-paintings-to-the-rembrandt-database.html',
    },
  ],
};
