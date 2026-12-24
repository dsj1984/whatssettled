import type { SourceManifest } from '@whatssettled/adapter-kit';
import type { SourceReport } from './ingest.ts';

const LISTED = 20;

function list(title: string, lines: readonly string[]): string[] {
  if (lines.length === 0) return [];
  const rest = lines.length - LISTED;
  return [
    `  ${title}`,
    ...lines.slice(0, LISTED).map((line) => `    ${line.replace(/\s+/g, ' ')}`),
    ...(rest > 0 ? [`    and ${rest} more`] : []),
  ];
}

/** For a terminal and the Actions log. */
export function formatReport(reports: readonly SourceReport[]): string {
  return reports
    .flatMap((report) => [
      `${report.sourceId}: ${report.outcome}${report.degraded ? ' (degraded)' : ''}`,
      ...Object.entries(report.counts).map(([name, count]) => `  ${name.padEnd(18)} ${count}`),
      ...list('problems', report.problems),
      ...list('notes', report.notes),
      ...list('status changes', report.statusChanges),
    ])
    .join('\n');
}

/** SOURCES.md of the data repository: who the data comes from, and on what terms. */
export function formatSources(manifests: readonly SourceManifest[]): string {
  const sections = manifests
    .filter((manifest) => manifest.state !== 'hidden' && manifest.state !== 'shadow')
    .map((manifest) => {
      const { license, access } = manifest;
      return [
        `## ${manifest.name}`,
        '',
        `- **Credit:** ${manifest.attribution}`,
        `- **Home:** <${manifest.homeUrl}>`,
        `- **License:** ${license.spdx ?? 'None stated'}${license.note ? `. ${license.note}` : ''}. Checked ${license.checkedAt}`,
        ...(access.termsUrl ? [`- **Terms:** <${access.termsUrl}>`] : []),
        ...(manifest.upstream ? [`- **Copies from:** \`${manifest.upstream}\``] : []),
        `- **Kept here:** ${manifest.stores.join(', ')}`,
      ].join('\n');
    });
  return [
    '# Sources',
    'Written by the pipeline from the source manifests. Changes made here are overwritten.',
    ...sections,
  ]
    .join('\n\n')
    .concat('\n');
}
