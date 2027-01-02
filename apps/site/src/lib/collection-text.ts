import type { SeriesSlug } from '../explore/series.ts';

/** What the pages of one collection share, because all its entries ask the same question. */
export interface CollectionText {
  /** How anyone finds out: what is measured or compared, and what makes it hard. */
  how: string;
  /** Why such an entry matters, and what an answer changes outside its own field. */
  why: string;
}

/**
 * Written once for a whole collection, so it must be true of every entry, settled or not. It
 * names no result and no record. The owner allowed these texts for health and genes too
 * (2026-12-28), where all other text by AI waits for a medical reader.
 */
export const COLLECTION_TEXTS: Readonly<Record<SeriesSlug, CollectionText>> = {
  detections: {
    how: 'Lasers measure the length of arms that are kilometers long. A passing gravitational wave changes that length by far less than the width of an atom. So do small tremors in the instruments. Researchers compare detectors that are far apart and work out how often noise alone would look like this.',
    why: 'These waves come from black holes and neutron stars that collide, and most of those collisions give off no light that we can see. Each real signal adds to the count of such objects. Together they show how heavy stars end and test Einstein’s theory of gravity.',
  },
  planets: {
    how: 'Most planets around other stars are too faint to see, so astronomers watch the star. It may dim when a planet passes in front of it, or wobble as the planet pulls on it. A second star or spots on the star can look the same, so the signal has to be checked in other ways.',
    why: 'Each planet that holds up helps to show how common other worlds are, and whether a solar system like ours is usual. The best ones become targets for telescopes that look for air and water. A false one wastes that time.',
  },
  particles: {
    how: 'Most particles fall apart long before anyone could see them. Detectors record the pieces, and physicists look for more events at one energy than chance would give. A particle counts as established once the signal is strong and other experiments or analyses support it.',
    why: 'The list of particles is the test of our best theory of matter. A particle that should exist and does not, or the other way around, would show where the theory fails. The detectors and methods built for this work are also used in medicine and industry.',
  },
  measurements: {
    how: 'Several experiments measure the same quantity in different ways, and each gives a range for its error. When the results are further apart than those errors allow, at least one experiment has missed something, or chance played a larger part than usual.',
    why: 'Other calculations rely on the average of these results. A real difference could point to new physics, but a hidden error is a more common cause. Finding it makes later experiments better.',
  },
  species: {
    how: 'Zoologists compare bodies, skulls, calls and DNA, and look at whether two groups breed with each other where they meet. There is no single line between a species and a local form, so experts can read the same evidence differently.',
    why: 'Laws, red lists and money for conservation mostly count species. An animal that turns out to be a species of its own may have a small range and need protection that nobody planned for. One that is merged into another can lose its own place on such lists.',
  },
  birds: {
    how: 'Ornithologists compare feathers, songs, size and DNA, and look at whether two groups breed with each other where they meet. The main world lists of birds weigh this evidence by their own rules, so they do not always agree.',
    why: 'Laws, red lists and bird counts work with species. When a bird is split in two, each part has a smaller range and may need protection of its own. When lists differ, counts of the same birds can not be compared directly.',
  },
  'marine-species': {
    how: 'Specialists compare the shape of the body, and more and more often DNA, with the specimen that the name was first given to. Many names turn out to be a second name for an animal that was described before.',
    why: 'Fishing rules, protected areas and studies of a warming sea all count species. If one animal has two names, it seems rarer than it is. If two animals share a name, one of them can vanish without anyone noticing.',
  },
  'marine-families': {
    how: 'A family groups species that share a common ancestor. Specialists check each name in it against specimens, older descriptions and, where they can, DNA. Some names prove to be doubles, and others are too poorly described to place.',
    why: 'Counts of life in the sea rest on lists like this one. They are used to choose protected areas and to see what is lost as the sea warms. A doubtful name makes both less certain.',
  },
  volcanoes: {
    how: 'Few eruptions were seen and written down. For the others, geologists date ash, lava and the burned wood under them. A remote volcano may never have been studied, so a lack of evidence does not show that it has been quiet.',
    why: 'A volcano that has erupted since the last ice age may do so again. The answer helps to decide where to place instruments, how to plan evacuations and where aircraft may meet ash.',
  },
  places: {
    how: 'Ancient texts, inscriptions and maps name the place, sometimes with distances to others. Scholars match that with ruins, finds and names that lived on. Often more than one site fits, and some places left no trace that has been recognized.',
    why: 'A place on the map ties written history to the ground. It shows how far trade, armies and beliefs reached, and it tells archaeologists where to dig and what to protect from building work.',
  },
  ages: {
    how: 'Geologists look for one layer of rock where a change can be followed around the world, such as the first appearance of a fossil. An international commission then votes on that spot as the marker for the start of the age.',
    why: 'With an agreed marker, scientists everywhere mean the same thing by the same name. That lets them compare past climates and extinctions between continents. Geologists who look for water, metals or fuel use the same time scale.',
  },
  periods: {
    how: 'Archaeologists date a period from objects, layers of soil, written records and radioactive carbon. The change from one period to the next was gradual and came at different times in different places, so scholars may draw the line in different years.',
    why: 'Museums, excavations and databases use such names to say how old a find is. When two groups give a name different years, their finds seem to be of the same time when they are not.',
  },
  materials: {
    how: 'A computer predicts that these elements can form this material. Then somebody has to mix and heat them, and check the result with X-rays. A material can be possible on paper and still fall apart, or turn into something else on the way.',
    why: 'Computers propose new materials far faster than laboratories can make them. Each test shows how far the predictions can be trusted. Better predictions shorten the search for materials for batteries, tools, magnets and electronics.',
  },
  crystals: {
    how: 'X-rays passed through a crystal show where its atoms sit. The measured data are published with the structure, so others can check whether the two fit and whether the chemistry makes sense. A journal withdraws a structure when that check fails.',
    why: 'Chemists design medicines and materials from databases of crystal structures, and computers learn from them. A false structure can mislead work that never mentions it.',
  },
  schemes: {
    how: 'Nobody can prove outright that a scheme like this is safe. Experts attack it in public for years, and trust grows as the attacks fail. One good attack is enough to break it, or to force larger keys.',
    why: 'Schemes of this kind protect payments, messages and software updates. Some are meant to hold even against future quantum computers. If one is broken after it is in use, everything that relies on it has to change.',
  },
  reruns: {
    how: 'Other researchers take the program and data of the paper, run them again and compare the results. It can fail because a file is missing, the software is too old, or the result depended on one machine.',
    why: 'New software is built on results like this one. If others can run the work again, they can trust it, improve it and use it. If they can not, time and money go into something that may not hold.',
  },
  'test-scores': {
    how: 'The maker of an AI model reports how many questions of a fixed test it answered correctly. Somebody else then gives the model the same test and counts again. Scores vary a little by chance and by how the questions are put, so a small gap says nothing.',
    why: 'People choose AI models by such scores, and companies advertise with them. If an outside run gets the same score, the report can be trusted. A high score on one test does not show that a model is good at other work.',
  },
  languages: {
    how: 'Linguists compare basic words and grammar, and look for sounds that differ in a regular way. Chance and borrowed words can look like family ties. After some thousands of years, the signs of a shared origin mostly fade.',
    why: 'Related languages show which peoples share a past, often where there is no written history. A language without relatives may be the last witness of a group that has vanished. When it dies out, that evidence is lost.',
  },
  ciphers: {
    how: 'Readers count how often each sign appears and compare that with letters in languages of the time. A key kept in an archive, or a copy in plain text, helps. Short texts, spelling that varies and signs for whole words make it hard.',
    why: 'People wrote in code what they wanted to hide: orders, plots, deals and private lives. A document that can be read may change what historians know about them. The methods also help computers read other old handwriting.',
  },
  roads: {
    how: 'Old travel lists name the stops and the distances between them. Archaeologists look for paving, milestones and bridges, and for straight lines in photographs from the air. Later roads and fields have often covered the rest.',
    why: 'Roads show how goods, soldiers, ideas and diseases moved through the empire. Many towns and roads of today still follow them. Knowing the route also helps to protect what is left before something is built on it.',
  },
  'gamma-rays': {
    how: 'A space telescope can say only roughly where the rays come from. Astronomers look in that patch of sky for something that also shines in radio waves, X-rays or light, best of all in the same rhythm. Many patches hold several candidates, or none.',
    why: 'Gamma rays come from extreme places, such as spinning dead stars and the surroundings of huge black holes. Sources without a match could be a kind of object that nobody knows yet. Some searches for dark matter look among them too.',
  },
  asteroids: {
    how: 'A few nights of observations leave many paths possible, and some of them may cross the Earth. Each new sighting, or an old photograph on which the asteroid is found, narrows them down. Some asteroids are lost before that can happen.',
    why: 'An impact is a natural disaster that can be foreseen years ahead, and perhaps prevented. Early certainty gives time to act, and it also ends false alarms.',
  },
  programs: {
    how: 'Reviewers look for studies that compare pupils with the program and similar pupils without it. Studies in which chance decided who got it count most. Small or uneven groups can make a program look better or worse than it is.',
    why: 'Schools have little time and money, and pupils do not get a school year back. The rating helps teachers and districts choose. A program that worked in the studies may still do less in another school.',
  },
  'lost-species': {
    how: 'Searchers go back to where the animal was last seen, with local guides, cameras, sound recorders and tests for DNA in water. A photograph or a specimen has to rule out similar species. A search that finds nothing does not prove that it is gone.',
    why: 'An animal that is found again can still be protected. The find brings attention and money to its habitat, and often to other species there. It also shows how careful one must be before calling something extinct.',
  },
  recoveries: {
    how: 'Biologists count the animals or plants over many years and look at the dangers that put them on the list. A species can leave the list because it recovered, because it died out, or because new data showed that it should not have been there.',
    why: 'Leaving the list ends most of the legal protection. If that comes too early, the species may decline again. If it is right, it shows which measures work and frees money for others.',
  },
  faults: {
    how: 'Geologists look for land that is broken or shifted, and dig trenches across the fault to date layers that moved. Where wind, rivers or cities have wiped out the traces, the last movement can be hard to date.',
    why: 'A fault that moved in recent geological times can move again. Hazard maps use the answer, and so do rules on where and how strongly to build homes, dams and pipelines.',
  },
  tsunamis: {
    how: 'Researchers compare old reports with records of tides, known earthquakes and layers of sand that a wave left on land. A storm or a mistaken date can look like a tsunami in an old text.',
    why: 'Large tsunamis are rare, so the past is the best guide to where they strike and how high they reach. Coastal towns use such records for warning systems, escape routes and building rules. A false entry can distort both.',
  },
  craters: {
    how: 'A round shape is not enough, because volcanoes, salt and sinking ground make them too. Geologists look for minerals changed by a shock that nothing else on Earth’s surface causes, or for traces of the object itself. Old craters are often worn away or buried.',
    why: 'Each proven crater helps to show how often the Earth is hit and by how much. Large impacts have changed the history of life, and some craters hold metals, oil or water.',
  },
  films: {
    how: 'Early film was fragile and burned easily, and many studios threw copies away. Archives and collectors still find reels, sometimes in another country and under another title. A find may be only a part of the film.',
    why: 'Film recorded how people lived, worked and dreamed in the early 1900s. When a copy turns up, historians can judge the film itself and not just what was written about it. Old reels decay, so the time to find them is limited.',
  },
  masters: {
    how: 'Art historians group works by style and technique, and then look for a name in contracts, tax lists and church records. Few painters of that time signed their work, and many records were lost.',
    why: 'A name connects the works with a life: a town, a teacher, a client. It can change what museums write beside a painting, and show how styles spread from one place to another.',
  },
  islands: {
    how: 'Sailors reported land that others could not find again. Fog, icebergs, floating pumice and wrong positions can all look like an island. Searches at the given place, and later satellites, decide whether anything is there.',
    why: 'Such islands stayed on maps for a long time, and ships changed course or went searching because of them. Their stories show how an error is copied from one map to the next, which still happens with data today.',
  },
  'crime-programs': {
    how: 'Reviewers look for studies that compare people or places with the program and similar ones without it. Crime also rises and falls for other reasons, so a simple before and after can mislead.',
    why: 'Police, courts and cities spend public money on such programs, and people’s safety and freedom depend on them. Some well-meant programs have no effect or do harm. The rating helps to choose, but another city may see a different result.',
  },
  'wildlife-actions': {
    how: 'Researchers gather the studies that tested the action, and a panel of experts scores what they show, how certain it is and whether it does harm. Many actions have been tested only once or twice. What works for one species or place may fail for another.',
    why: 'Money for nature is short, and many measures are used out of habit. Knowing what works helps wardens, farmers and planners to spend it well. An action that does not help can cost a species time that it does not have.',
  },
  'job-programs': {
    how: 'Reviewers compare people who were offered the program with similar people who were not. Many would have found a job anyway, so only the difference between the groups counts.',
    why: 'Public money pays for such programs, and for the people in them a steady job is at stake. The rating helps agencies to choose what to offer. The result can differ in another place or when jobs are scarce.',
  },
  'family-programs': {
    how: 'Reviewers look for studies that compare families who got the program with similar families who did not, and that follow both for some time. With few families in a study, chance can hide or imitate an effect.',
    why: 'These programs are meant to keep children safe and families together. Agencies use such ratings to decide what to pay for. A program that does not help takes the place of one that might.',
  },
  paintings: {
    how: 'Experts compare the brushwork, study the paint and the wood or canvas, and trace who owned the painting. Artists had pupils and followers who painted like them, so style alone may not decide it.',
    why: 'The name beside a painting changes what we think an artist did, and often what the painting is worth. A firm answer also brings to light pupils and followers whose work was hidden under a famous name.',
  },
  minerals: {
    how: 'A mineral is defined by what it is made of and how its atoms are arranged. An international commission checks both before it accepts a new one. Many older names came before those rules, and some prove to be mixtures or varieties of another mineral.',
    why: 'Minerals are the source of metals, cement, salt and the parts of electronics. They also record how hot and deep a rock once was. A clear list lets miners, chemists and museums mean the same thing by one name.',
  },
  'solar-cells': {
    how: 'An independent laboratory shines a standard light on the cell and measures the electricity that comes out. Small cells are easier to make well than large panels, so size matters when results are compared.',
    why: 'A more efficient cell gives more electricity from the same roof or field. A record in a laboratory still has to become cheap and last for decades outdoors before it changes a power bill.',
  },
  plans: {
    how: 'Solvers cut the possible plans into groups and discard whole groups that can not hold the best one. A plan counts as the best only when the rest are ruled out. Some problems are found to have no plan that meets all the conditions.',
    why: 'Airlines, power grids, factories and delivery services use the same kind of mathematics to plan their work. Test problems like this one show which solvers are good. Better solvers save fuel, time and money.',
  },
  schedules: {
    how: 'One search looks for shorter schedules. Another proves that no schedule can be shorter than some length. The case is closed when the two meet, but the number of possible schedules grows enormously with every job.',
    why: 'Factories, hospitals and data centers face the same puzzle every day: too many tasks for too few machines. Methods that do well on shared test cases can be used on real ones.',
  },
  projects: {
    how: 'Programs search for ever shorter plans, and others prove how short a plan could possibly be. When both give the same length, nothing can beat the plan. The number of possible plans is far too large to try them all.',
    why: 'Building sites, software teams and factories all have tasks that wait for each other and share people and machines. These test projects show which planning methods work, before anyone relies on them.',
  },
  'schedule-rules': {
    how: 'A fast method for every case settles it one way. The other way is a proof that such a method would also solve a large family of hard problems, for which nobody has found one. Small changes to the rules can turn an easy problem into a hard one.',
    why: 'The answer tells planners what to expect. If a fast method exists, a computer can find the best schedule even for many jobs. If not, it is wiser to look for a schedule that is good enough.',
  },
  layouts: {
    how: 'Programs swap places to find cheaper layouts, while others prove a cost that no layout can go below. The best layout is known when the two meet. Even with a few dozen things, there are far too many layouts to try.',
    why: 'The same problem appears when rooms are placed in a hospital, machines in a factory, parts on a chip or letters on a keyboard. Shared test cases show which methods can be trusted there.',
  },
  tours: {
    how: 'Good round trips are quick to find. The hard part is a proof that none is shorter. Programs calculate a length that no trip can go below and raise it step by step until it meets the best trip found.',
    why: 'Delivery routes, telescopes that turn from star to star and machines that drill circuit boards all need short round trips. Methods first tested on this puzzle are now used in many kinds of planning.',
  },
  knots: {
    how: 'To show that a number is large enough, it takes one picture in which the knot comes undone. To show that no smaller number works, mathematicians calculate properties that a knot keeps however it is moved. Sometimes those are too weak to decide.',
    why: 'Long strands of DNA become knotted in living cells, and enzymes undo them by passing one strand through another. Knots also appear in long molecules and in physics. The tables of small knots are where new ideas are tested first.',
  },
  'exact-numbers': {
    how: 'An example shows that the number can be reached. A proof, often with a long computer search, shows that nothing better exists. Each step up in size can make the search many times longer.',
    why: 'Puzzles like these are easy to state and test the limits of both proof and computers. Some have turned out to be useful in codes, radio and the design of experiments, but most are studied for their own sake.',
  },
  accidents: {
    how: 'Investigators examine the wreckage, records of the plant and samples, and talk to witnesses. They ask what failed, and also why the plant allowed it to happen. Fire and explosions often destroy part of the evidence.',
    why: 'The people who work in and live near such plants need to know that it will not happen again. The findings have led to safer equipment, training and rules, also at plants that had no accident.',
  },
  investigations: {
    how: 'Investigators collect recordings, damaged parts, data and the accounts of people who were there. They rebuild the order of events and test each explanation against it. Often several small failures came together.',
    why: 'The aim is to keep it from happening again, not to blame anyone. The findings change designs, training and rules, and so protect people who will never hear of the case.',
  },
  'solid-reactions': {
    how: 'The two powders are mixed and heated for a set time. X-rays then show which crystals are in the sample. An answer holds for that temperature and time, because a reaction can be too slow to see, or need more heat.',
    why: 'Ceramics, battery materials and many parts of electronics are made by heating powders. Tables of what reacts, and what does not, save failed attempts. They also teach computers to plan how to make new materials.',
  },
  'grammar-questions': {
    how: 'Linguists read descriptions of each language and code the answer. Many languages have only a short description, or none, so some answers are missing. Related languages often share a feature because they inherited it.',
    why: 'The pattern shows what human languages have in common and how far they can differ. It helps to trace how peoples moved and met. It also shows which languages need to be described while people still speak them.',
  },
  'proof-topics': {
    how: 'People write definitions and proofs in a language that a computer can check. It accepts a proof only when it can follow every step. The computer can not judge whether a definition says what its author meant.',
    why: 'A checked proof does not depend on a tired reader who missed a gap. Others can build on it, and programs that look for new proofs learn from it. The same tools check software and chips that must not fail.',
  },
  'english-waters': {
    how: 'The agency measures plants, fish, insects and chemicals in each water, and grades it by the worst of them. One poor result can therefore pull down a water that is good in all other ways.',
    why: 'People drink, swim, fish and farm with this water. The grades show where sewage, farms or changed river beds do harm, and where money for repairs should go.',
  },
  'music-manuscripts': {
    how: 'Scholars compare the piece with others by the same composer and look for a second copy under another name. The handwriting and the paper give clues too. Copyists and sellers sometimes added a famous name, or guessed.',
    why: 'The answer decides whose name stands on programs, recordings and editions. It can take a piece away from a famous composer and give it to one who was forgotten.',
  },
  'looted-art': {
    how: 'Researchers trace who owned the work, from letters, sale records and photographs. Gaps are common, above all in times of war or colonial rule. Then a court, a panel or a museum has to weigh what happened, and laws differ between countries.',
    why: 'For families and peoples from whom things were taken, a return can be a form of justice. Each case also shapes how museums check what they own, and what they do with the next claim.',
  },
  wrecks: {
    how: 'Surveyors scan the seabed with sound, and divers or cameras look for what fits the ship: its size, its engine, a bell with a name. Reports of where a ship sank are often wrong by miles, and wrecks fall apart.',
    why: 'A wreck can be a grave, and finding it gives families an answer. It can also be a danger to ships, hold oil or explosives, or tell historians how a ship was really lost.',
  },
  'dated-manuscripts': {
    how: 'Few scribes wrote down the year. Specialists compare the handwriting, the decoration and the parchment with books whose date is known. That mostly gives a span of decades, and two specialists may differ.',
    why: 'Dates show when and where a text was copied and read. From many such books, historians can follow how learning traveled through Europe in the early Middle Ages.',
  },
  stopping: {
    how: 'No single method can decide this for every possible program, which Alan Turing’s work showed in the 1930s. For one program, a tool looks for a quantity that shrinks at every step, which proves that it stops. Or it looks for a loop that never ends.',
    why: 'A program that never stops can freeze a phone, a car or a server. Tools that are tested on collections like this one help to find such faults before software is used.',
  },
  wars: {
    how: 'Researchers read news, reports and treaties, and use fixed rules for what counts as a war and as its end. Fighting can fade away without an agreement, and later start again, so the end is not always clear.',
    why: 'How a war ends may affect whether peace lasts. Mediators, aid agencies and governments use such records to learn from earlier wars.',
  },
  'bank-projects': {
    how: 'After a project closes, the bank’s own evaluators compare what it set out to do with what was delivered. The rating is about its goals. It does not show what would have happened without the project.',
    why: 'Such projects are paid with loans that a country has to repay, or with aid. The ratings help to show which kinds of project work, and where the next ones should be planned in another way.',
  },
  'competition-cases': {
    how: 'Most cases ask whether customers still have enough other companies to choose from. The authority looks at market shares, prices and what customers and rivals say. For a merger it has to judge a future that nobody can observe.',
    why: 'With too little competition, people may pay more and get less choice or worse service. A decision can stop a merger, change it or end a practice, and it guides what other companies do.',
  },
  // Health and genes: how the evidence is judged, never what a patient should do.
  genes: {
    how: 'Researchers look for people with the disease who carry changes in the gene, and check whether the changes follow the disease through families. Work with cells and animals can show how the gene could cause it. Everyone carries rare changes, so one or two patients prove little.',
    why: 'Laboratories use such ratings to choose which genes to test. A firm link can give a family the cause of an illness after years of searching. A weak link that is taken for a firm one can lead to a wrong diagnosis.',
  },
  variants: {
    how: 'Specialists weigh several kinds of evidence by fixed rules: how common the change is, whether it follows the disease in families, and what it does to the protein. The change can be rated as harmful, harmless or uncertain. A rating may change as more people are tested.',
    why: 'The same gene can carry a change that causes disease and many that do nothing. The rating decides how a laboratory reports a test result. An uncertain one is hard for families, because it neither explains an illness nor rules out a cause.',
  },
  proteins: {
    how: 'A gene shows only that the body could make a protein. Proof comes from finding pieces of the protein itself, often by breaking up a sample and weighing the parts. Some proteins are made only in a few cells, at one time in life or in tiny amounts.',
    why: 'Proteins do most of the work in the body, and most medicines act on them. A full list of those that exist is a base for research on almost any disease. A false entry sends researchers after something that is not there.',
  },
  enhancers: {
    how: 'Researchers place the stretch of DNA in a mouse embryo, next to a gene that makes a dye. Where color appears, the stretch has switched the gene on. The test looks at one stage of growth, so a switch that works at another time is missed.',
    why: 'Such switches decide where and when a gene is used, which is how one set of genes can build a heart and a brain. Many of the small DNA differences linked to common diseases lie outside genes, and switches like these may explain some of them.',
  },
  motifs: {
    how: 'In the laboratory, the protein meets a huge mix of short pieces of DNA. Researchers read which pieces it holds on to. For some proteins no test has worked, and the answer is taken from a similar protein.',
    why: 'Proteins of this kind turn genes on and off. If we know the letters they look for, we can read more of the DNA that makes no protein. That helps to understand how cells differ, and how a small change in DNA can lead to disease.',
  },
  'cell-genes': {
    how: 'Researchers switch the gene off and see whether the cell still grows. They also compare it with known genes of other living things. A gene can be essential and still look like nothing that has been studied before.',
    why: 'This cell has close to the smallest set of genes that it can live with. If we knew what each one does, we could describe a whole living cell for the first time. That may help to build cells that make medicines or materials.',
  },
  approvals: {
    how: 'An early approval rests on a sign that is likely to predict a benefit, such as a tumor that shrinks. The company then has to run further studies. They can confirm that patients live longer or better, or show that they do not.',
    why: 'Early approval brings a medicine to seriously ill people years sooner. The price is that some of these medicines later prove not to help for that use. What the later studies show tells how well the shortcut works.',
  },
  'eu-drugs': {
    how: 'The agency reads the company’s studies and weighs what the medicine does for patients against its harms. It can turn a medicine down because the harms are too great, or because the studies do not show enough.',
    why: 'The decision affects patients in the whole European Union. A refusal protects people from a medicine whose benefit is not shown, but may also leave them without a treatment. The reasons show companies what better studies need.',
  },
  carcinogens: {
    how: 'Experts combine studies of people who came into contact with the substance, tests on animals, and work on how it acts in cells. People meet many substances over many years, so it is hard to single one out. The rating says whether it can cause cancer, not how large the risk is.',
    why: 'Such ratings are a base for limits at work, in water, in food and in air. How much a person takes in, and for how long, matters as well. A substance without a clear rating has not been shown to be safe.',
  },
  'health-claims': {
    how: 'Scientists of the European Food Safety Authority look for studies in people that tested this food and this effect. The effect has to be a real benefit, and the food has to be described exactly. The European Commission then decides whether a label may say it.',
    why: 'Shoppers pay more for food that promises health. In the European Union, a label may make only the claims that were allowed. A claim that was turned down is not proven false; the evidence did not show it.',
  },
  'rare-diseases': {
    how: 'The register of rare diseases is compared with the lists of medicines that were approved for them. An approved medicine may ease the disease or slow it down without curing it. General care, such as surgery or medicines for pain, is not counted here.',
    why: 'Each rare disease affects few people, but together they affect many millions. With so few patients, studies are hard to run and companies have little to gain. Knowing which diseases have no medicine shows where research is most needed.',
  },
  'liver-harm': {
    how: 'Doctors report liver injury in people who took the drug, and experts judge whether the drug or something else caused it. The injury is often so rare that studies before approval do not find it. The more reports fit the same pattern, the surer the link.',
    why: 'Harm to the liver is one of the main reasons why medicines are withdrawn or get a warning. A known link helps doctors to recognize an injury early. That a drug can harm the liver does not say how often it does, and it is no reason to stop a medicine without asking a doctor.',
  },
  'court-cases': {
    how: 'Lower courts can read the same law in different ways. The Supreme Court picks a small share of the cases that it is asked to hear. The judges read written arguments, question both sides in public and then vote. The majority writes down its reasons.',
    why: 'Every other court in the United States has to follow the rule that the Court sets. So one case can change what the police, companies, schools or the government may do everywhere in the country.',
  },
  'device-recalls': {
    how: 'The company and the FDA look at returned devices, complaints, records from the factory and software logs. They try to make the fault happen again. Several parts can fail together, and the first guess may be wrong.',
    why: 'The FDA puts a recall in its most serious class when the fault could badly hurt or kill somebody. Knowing the cause shows which other devices are affected, and helps engineers to avoid the same fault in new ones.',
  },
  'food-ingredients': {
    how: 'In the United States a company may decide for itself that an ingredient is safe, and then tell the FDA why. The FDA reads the studies that the company sends and can object, accept the reasons, or stop when the company takes its notice back. It does no tests of its own.',
    why: 'New proteins, sweeteners, enzymes and bacteria reach food in this way. The answer covers only the use that the company described. Other countries have their own rules.',
  },
  'fish-stocks': {
    how: 'Nobody can count fish in the sea. Scientists combine catches, test hauls, the ages of fish and computer models to work out how many there are, and compare that with the size that can keep up with fishing. For many stocks there are too few data.',
    why: 'Limits on catches rest on these numbers. If a stock is too small, fishing may have to stop until it grows back. If nobody knows its size, the limit is a cautious guess, and both the fish and the people who live from them carry the risk.',
  },
  'mouse-lifespans': {
    how: 'Three laboratories each give the compound in food to mice that are not all alike, and count how long they live next to mice on plain food. The same test in three places makes a lucky result less likely. Each test takes years, and a small effect can still be missed.',
    why: 'Many compounds are said to slow aging, and few are tested with this much care. A clear result in mice is a reason to study how the compound works. It does not show that it is safe or works in people.',
  },
  'slow-decays': {
    how: 'The energy of an atom shows whether it could turn into another one. If the decay is slow enough, hardly any atom does so within a human life. Physicists watch a large pure sample for years, deep underground, where little other radiation reaches it.',
    why: 'Such decays test the theory of the atomic nucleus. One very rare kind, if it is ever seen, would show that neutrinos are their own antiparticles, which could help to explain why the universe has more matter than antimatter.',
  },
};

/** The question of an entry whose title only names a thing, for the collections that have such. */
const QUESTIONS: Partial<Record<SeriesSlug, (title: string) => string | null>> = {
  'crime-programs': (title) => {
    const [, program, outcome] = /^Effect of (“.+”) on (.+)$/.exec(title) ?? [];
    return program && outcome ? `What effect does ${program} have on ${outcome}?` : null;
  },
  'proof-topics': (title) => `Which results about “${title}” have a proof that a computer checked?`,
  'test-scores': () =>
    'Does somebody else who runs this test get the score that the maker reported?',
  reruns: () => 'When others run the program of this paper again, do they get the same results?',
};

export function collectionQuestion(kind: SeriesSlug | null, title: string): string | null {
  return (kind && QUESTIONS[kind]?.(title)) ?? null;
}
