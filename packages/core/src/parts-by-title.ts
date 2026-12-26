import { type Place, placeOfOwnField } from './fields.ts';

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

/** The narrower place that a title leads to, or the same place. */
export function narrowedByTitle(place: Place, title: string): Place {
  const parts = BY_TITLE[place.rows.at(-1)?.id ?? ''];
  // A rated program is about what it should improve, and not about the words in its name.
  const about = title.startsWith('Effect of ') ? (title.split(' on ').at(-1) ?? title) : title;
  const part = parts?.find(([, words]) => words.test(about))?.[0];
  return (part === undefined ? null : placeOfOwnField(part)) ?? place;
}
