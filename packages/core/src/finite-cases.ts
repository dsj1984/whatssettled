/**
 * Lists of test cases that ask one finite question each, such as the shortest tour through
 * these cities. A finite calculation answers each of them, so nobody has to read them to know.
 */
const FINITE_SOURCES: ReadonlySet<string> = new Set([
  'miplib',
  'minlplib',
  'psplib',
  'qaplib',
  'salesman-tours',
  'scheduling-benchmarks',
  'steinlib',
]);

/** Takes the ID of the source record version that a statement came from. */
export function isFiniteCase(sourceRecordVersionId: string | null): boolean {
  return FINITE_SOURCES.has(sourceRecordVersionId?.split(':')[0] ?? '');
}
