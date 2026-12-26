import type { SourceManifest } from '@whatssettled/adapter-kit';
import type { ClaimsReport } from './claims/index.ts';
import type { DeriveReport } from './derive.ts';
import type { SourceReport } from './ingest.ts';
import type { ResolveReport } from './resolve/index.ts';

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

export function formatResolve(report: ResolveReport): string {
  const heldBack = Object.entries(report.findings.heldBack).map(
    ([why, count]) => `${count} ${why}`,
  );
  const waiting = Object.entries(report.listed.heldBack).map(([why, count]) => `${count} ${why}`);
  const sources = new Set([...Object.keys(report.matched), ...Object.keys(report.unmatched)]);
  return [
    `${report.problems} problems with ${report.statements} statements`,
    ...[...sources].map((source) => {
      const rules = Object.entries(report.matched[source] ?? {});
      const matched = rules.map(([rule, count]) => `${count} by ${rule}`).join(', ');
      return `  ${source}: ${matched || 'none'}, ${report.unmatched[source] ?? 0} without a problem`;
    }),
    `Findings: ${report.findings.listed} with a page. Held back: ${heldBack.join(', ') || 'none'}`,
    `Pages from lists: ${report.listed.listed}. Held back: ${waiting.join(', ') || 'none'}`,
    ...list(
      'Pages that joined another one with the same title',
      report.listed.joined.map(([into, key]) => `${key} into ${into}`),
    ),
    ...list('New pages kept back as probable duplicates', report.listed.suspected),
    `Possible matches: ${report.queued} to review, ${report.waiting} waiting behind them, ${report.discarded} too weak`,
  ].join('\n');
}

export function formatClaims(report: ClaimsReport): string {
  const rules = Object.entries(report.byRule).map(([rule, count]) => `${count} by ${rule}`);
  return [
    `${report.linked} claims about statements we list. Links: ${rules.join(', ') || 'none'}`,
    ...Object.entries(report.unlinked).map(
      ([source, count]) => `  ${source}: ${count} claims about nothing we list`,
    ),
    ...list('Curated links that point at nothing', report.unknown),
    ...list('Proof links that fit more than one claim', report.ambiguous),
  ].join('\n');
}

export function formatDerive(report: DeriveReport): string {
  return [
    `Disagreements on ${report.statements} statements`,
    ...Object.entries(report.disagreements).map(([type, count]) => `  ${type.padEnd(18)} ${count}`),
    `${report.newChanges} headlines changed since the last run`,
  ].join('\n');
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
