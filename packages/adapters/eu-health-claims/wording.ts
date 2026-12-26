/** How a claim of the register becomes a question. The register has it in the words of whoever asked. */

/** Foods that the register writes with a capital, and that are no names. */
const COMMON = new Set(
  `Activated Almonds Alpha Alpha-linolenic Anthocyanins Antioxidant Antioxidants Apple Arabinoxylan
  Arginine Ascorbic Astaxanthin Banana Barley Berries Beta Beta-alanine Beta-carotene Beta-Carotene
  Beta-glucans Beta-palmitate Betaine Biotin Black Blackcurrant Boron Branched Branched-chain
  Caffeine Calcium Calcium-containing Carbohydrate Carbohydrate-electrolyte Carbohydrates Carnitine
  Casein Cherries Chewing Chitosan Chloride Chlorogenic Chlorophyll Choline Chondroitin Chromium
  Citrulline-malate Citrus Cocoa Coenzyme Coffee Collagen Conjugated Copper Corn Cranberry Creatine
  Dairy Decaffeinated Docosahexaenoic Egg Eicosapentaenoic Essential Evening Fat-free Fish Flavonoids
  Flax Flaxseed Fluoride Folate Folic Foods Fructo-oligosaccharide Fructo-oligosaccharides
  Fructooligosaccharides Fructose Fruits Galacto-oligosaccharides Gamma Gamma-linolenic Glucomannan
  Glucosamine Glucose Glutamine Glycerol Glycomacropeptide Grape Green Guar Guava Hesperidin Honey
  Horseradish Hyaluronic Hydroxypropyl Inositol Iodine Iron Isoflavones Isomalto-oligosaccharides
  Konjac Lactase Lactotripeptides Lactulose Lecithin Lemon Lignans Linoleic Live Long Lutein
  Lutein/zeaxanthin Lycopene Lycopenes Lysine Magnesium Manganese Meal Meat Medium Melatonin Melon
  Methionine Methylsulfonylmethane Milk Molybdenum Monounsaturated Mycoprotein Natural Niacin
  Non-digestible Nucleotides Oat Oats Oleic Olive Omega Omega-3 Ornithine Pantothenic Partially Peanuts
  Pectins Peptides Phenylalanine Phosphatidylcholine Phosphorus Phytosterols Pine Plant Policosanol
  Policosanols Pollen Polydextrose Polyphenols Pomegranate Potassium Proanthocyanidins Protein
  Resistant Riboflavin Rutin Rye Selenium Shark Silica Silicon Slowly Sodium Soy Soya Sterols Sugar
  Sugar-free Sulphur Sulfur Table Taurine Thiamine Tomato Tyrosine Very Vitamin Vitamins Walnuts Water
  Water-soluble Cheese Dried Food Prune Purslane Rapeseed Resveratrol Royal Sialic Superoxide
  Tryptophan Vegetables Walnut Wheat Whey Xanthan Zeaxanthin Zinc`.split(/\s+/),
);

/** Signs that are encoded twice, and characters of an old encoding. */
const LEFT_BEHIND = {
  '&alpha;': 'α',
  '&beta;': 'β',
  '&le;': '≤',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&prime;': '′',
  '&reg;': '®',
  '&trade;': '™',
  '\u0092': '’',
  '\u0093': '“',
  '\u0094': '”',
  '\u0096': '–',
  '\u0099': '™',
};

export function tidy(text: string): string {
  return Object.entries(LEFT_BEHIND)
    .reduce((all, [from, to]) => all.replaceAll(from, to), text)
    .replace(/\s+/g, ' ')
    .trim();
}

const LONGEST_FOOD = 70;
/** Some companies wrote in French, German, Italian or Polish. */
const OTHER_LANGUAGE =
  /[àâäèéêëïîôöùûüß]|\b(?:de|d'|di|da|mit|aus|et|und|extrait|extrakt\w*|poudre|\w+extrakt|\w+wasser)\b/i;

/** The food, as part of a sentence. Null for an entry that does not name it shortly in English. */
export function foodOf(entry: string): string | null {
  const [, named] = /^Name of Food product:\s*(.+?)(?:\s+Description\b.*)?$/i.exec(entry) ?? [];
  let food = (named ?? entry).replace(/[.;:,\s]+$/, '');
  if (food.length > LONGEST_FOOD || /\((?:common name|nazwa)/i.test(food))
    food = food.replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '').trim();
  // Lost letters, entries that are a form with fields or a text of their own.
  if (OTHER_LANGUAGE.test(food) || food.split('(').length !== food.split(')').length) return null;
  if (food.length < 2 || food.length > LONGEST_FOOD || /[?*:=;\u0080-\u009f]|\. |\/\//.test(food))
    return null;
  const [first = ''] = food.split(/[ ,]/);
  return COMMON.has(first) ? food.charAt(0).toLowerCase() + food.slice(1) : food;
}

/** The start of an effect, and how to ask about it. The rest of the effect follows. */
const ASKS: readonly (readonly [RegExp, string])[] = [
  [/^contribution to (?:the )?/, 'contribute to '],
  [/^maintenance of (?:the )?/, 'help maintain '],
  [/^protection of (?:the )?/, 'help protect '],
  [/^reduction (?:of|in) (?:the )?/, 'help reduce '],
  [/^increase (?:in|of) (?:the )?/, 'help increase '],
  [/^improvement (?:of|in) (?:the )?/, 'help improve '],
  [/^enhancement of (?:the )?/, 'help enhance '],
  [/^stimulation of (?:the )?/, 'stimulate '],
  [/^changes in (?:the )?/, 'lead to changes in '],
  [/^alleviation of (?:the )?/, 'help relieve '],
  [/^relief of (?:the )?/, 'help relieve '],
  [/^function of (?:the )?/, 'support the function of the '],
  [/^/, 'help with '],
];

/** An effect that names the food again, or is a note of the office. */
const NO_EFFECT = /^(?:a |ethanol-water|lactobacillus|bifidobacterium|b\. |saccharomyces)|[?:]/;

/** Starts in lower case, unless its first word is written in capitals, such as DNA. */
export function effectOf(entry: string): string | null {
  const text = entry.replace(/[.;:,\s]+$/, '');
  const effect = /^[A-Z][^A-Z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  return effect === '' || NO_EFFECT.test(effect.toLowerCase()) ? null : effect;
}

export function askWhether(food: string, effect: string): string {
  const [pattern, ask] = ASKS.find(([start]) => start.test(effect)) ?? [/^/, 'help with '];
  return `Can ${food} ${ask}${effect.replace(pattern, '')}?`;
}
