/** Which code and data this build came from. Checked after every deploy. */
export function GET(): Response {
  return Response.json({
    code_commit: process.env.CODE_COMMIT ?? null,
    data_commit: process.env.DATA_COMMIT ?? null,
  });
}
