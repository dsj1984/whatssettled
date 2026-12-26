/** "lung non-small cell carcinoma". Names of genes and people keep their capitals. */
export function diseaseName(written: string): string {
  if (written === 'Solid Tumor') return 'a solid tumor';
  return written
    .replace(/\b[A-Z](?=[a-z])/g, (letter) => letter.toLowerCase())
    .replace(/\bT(?=\()|\bQ(?=\d)/g, (letter) => letter.toLowerCase())
    .replace(/\bmiT\b/g, 'MiT')
    .replace(/\bewing\b/g, 'Ewing')
    .replace(/\bhippel-lindau\b/g, 'Hippel-Lindau')
    .replace(/\bhodgkin\b/g, 'Hodgkin')
    .replace(/\bburkitt\b/g, 'Burkitt')
    .replace(/\blangerhans\b/g, 'Langerhans')
    .replace(/\bwilms\b/g, 'Wilms');
}

const FUSION = /^(\S+)::(\S+)(?: Fusion)?(?: (e\d+::e\d+))?$/;

function fusionName(first: string, second: string, parts: string | undefined): string {
  // The list writes "v" for a partner that varies.
  if (first === 'v') return `a fusion of ${second} with another gene`;
  if (second === 'v') return `a fusion of ${first} with another gene`;
  return `the ${first}::${second} fusion${parts ? ` (${parts})` : ''}`;
}

function oneChange(written: string): string {
  const [, first, second, parts] = FUSION.exec(written) ?? [];
  if (first && second) return fusionName(first, second, parts);
  const [gene = '', ...rest] = written.split(' ');
  const what = rest.join(' ');
  if (/^amplification$/i.test(what)) return `amplification of ${gene}`;
  if (/^(?:rearrangement|alteration|mutation)s?$/i.test(what)) {
    const kind = what.toLowerCase().replace(/s$/, '');
    return `${/^[aeiou]/.test(kind) ? 'an' : 'a'} ${kind} of ${gene}`;
  }
  if (what === 'ITD') return `an internal tandem duplication in ${gene}`;
  if (what.startsWith('Splice Site')) {
    return `the splice site change${what.slice('Splice Site'.length)} in ${gene}`;
  }
  return what === '' ? `a change in ${gene}` : `the change ${what} in ${gene}`;
}

/** "EGFR L858R" gives "the change L858R in EGFR". */
export const changeName = (profile: string): string =>
  profile.split(' OR ').map(oneChange).join(' or ');

/** "vemurafenib and cobimetinib". */
export const therapyNames = (written: string): string =>
  written
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .join(' and ');

export const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
