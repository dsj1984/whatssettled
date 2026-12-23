// Checks commit messages in the commit-msg hook and the pull request title in
// CI. Pull requests are squashed, so the title becomes the commit on main.
export default {
  extends: ['@commitlint/config-conventional'],
};
