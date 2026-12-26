/**
 * What agencies call a disease where Orphanet and Mondo have other words, by its number at
 * Orphanet. Compared with the approved uses by hand on 2026-12-26. A new medicine for a disease
 * that is called by one of its names needs no entry here.
 */
export const ALSO_CALLED: Readonly<Record<string, readonly string[]>> = {
  23: ['urea cycle disorders'],
  27: ['methylmalonic acidemia'],
  28: ['methylmalonic acidemia'],
  60: ['alpha1-proteinase inhibitor', 'alpha1-antitrypsin deficiency'],
  65: ['biallelic RPE65'],
  70: ['spinal muscular atrophy'],
  82: ['congenital antithrombin deficiency', 'hereditary antithrombin deficiency'],
  147: ['urea cycle disorders'],
  158: ['primary systemic carnitine deficiency'],
  277: ['adenosine deaminase deficiency'],
  328: ['hereditary factor X deficiency'],
  331: ['congenital factor XIII'],
  364: ['glycogen storage disease type Ia'],
  394: ['cystathionine beta-synthase'],
  395: ['methylenetetrahydrofolate reductase', 'MTHFR deficiency'],
  423: ['malignant hyperthermia'],
  528: ['Berardinelli-Seip syndrome', 'congenital generalised lipodystrophy'],
  540: ['primary hemophagocytic lymphohistiocytosis'],
  579: ['mucopolysaccharidosis I', 'MPS I'],
  581: ['Sanfilippo syndrome'],
  582: ['Morquio A syndrome'],
  583: ['mucopolysaccharidosis VI', 'MPS VI'],
  584: ['Sly syndrome', 'MPS VII'],
  614: ['non-dystrophic myotonic disorders'],
  664: ['urea cycle disorders'],
  684: ['non-dystrophic myotonic disorders'],
  722: ['plasminogen deficiency'],
  745: ['congenital protein C deficiency'],
  766: ['pyruvate kinase deficiency'],
  791: ['biallelic RPE65'],
  1501: ['adrenal cortical carcinoma'],
  2348: ['familial partial lipodystrophy'],
  32960: ['tumor necrosis factor receptor associated periodic syndrome'],
  77293: ['acid sphingomyelinase deficiency'],
  79273: ['acute hepatic porphyria'],
  79276: ['acute hepatic porphyria', 'acute intermittent porphyria'],
  79278: ['erythropoietic protoporphyria'],
  79301: ['bile acid synthesis disorders'],
  79303: ['bile acid synthesis disorders'],
  79402: ['junctional epidermolysis bullosa'],
  79404: ['junctional epidermolysis bullosa'],
  79408: ['dystrophic epidermolysis bullosa'],
  79473: ['acute hepatic porphyria'],
  89842: ['dystrophic epidermolysis bullosa'],
  34515: ['limb girdle muscular dystrophy type 2I'],
  90794: ['congenital adrenal hyperplasia'],
  231214: ['beta thalassemia'],
  231222: ['beta thalassemia'],
  231568: ['dystrophic epidermolysis bullosa'],
  247525: ['urea cycle disorders'],
  251359: ['sickle cell disease'],
  254875: ['thymidine kinase 2 deficiency'],
  271861: [
    'transthyretin amyloidosis',
    'transthyretin-mediated amyloidosis',
    'transthyretin amyloid',
  ],
  443197: ['erythropoietic protoporphyria'],
  528623: ['hereditary angioedema'],
  618891: ['acid sphingomyelinase deficiency'],
  693661: ['activated phosphoinositide 3-kinase delta'],
};

/** Diseases with a name that means something else in an approved use. */
export const NOT_FOR: ReadonlySet<string> = new Set([
  '35689', // "Lateral sclerosis", which is a part of amyotrophic lateral sclerosis
  '85320', // "Johnson syndrome", which is a part of Stevens-Johnson syndrome
  '466729', // An open duct in babies born too early, and not the kind that runs in families
]);
