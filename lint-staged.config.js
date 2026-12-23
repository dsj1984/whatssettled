// Pre-commit: only staged files, only fast checks. Biome applies its safe
// fixes, and lint-staged adds the result to the commit.
export default {
  '*': 'biome check --write --no-errors-on-unmatched --files-ignore-unknown=true',
  // --no-globs: lint the staged files only, not the globs in the config file.
  '*.md': 'markdownlint-cli2 --no-globs',
};
