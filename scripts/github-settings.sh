#!/usr/bin/env bash
# Applies this repository's GitHub settings, so they are reviewed like code.
# Safe to run again: each call sets a value rather than adding one.
#
# Needs `gh` signed in as an owner of the repository:
#   bash scripts/github-settings.sh
set -euo pipefail

repo=dsj1984/whatssettled

echo "Merging: squash only, titled by the pull request, auto-merge on, merged branches deleted"
echo "Unused tabs: wiki and projects off"
gh api --silent -X PATCH "repos/$repo" \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -F allow_auto_merge=true \
  -F delete_branch_on_merge=true \
  -f squash_merge_commit_title=PR_TITLE \
  -f squash_merge_commit_message=PR_BODY \
  -F has_wiki=false \
  -F has_projects=false

echo "Security: private vulnerability reports and dependency alerts on"
gh api --silent -X PUT "repos/$repo/private-vulnerability-reporting"
gh api --silent -X PUT "repos/$repo/vulnerability-alerts"

echo "Actions: read-only token by default, and workflows cannot approve pull requests"
gh api --silent -X PUT "repos/$repo/actions/permissions/workflow" \
  -f default_workflow_permissions=read \
  -F can_approve_pull_request_reviews=false

# This replaces any existing rule on main. No approvals are required, because
# one person maintains the repository. enforce_admins makes it bind them too.
echo "main: changes need a pull request with ci-required passing, no force-push or deletion"
gh api --silent -X PUT "repos/$repo/branches/main/protection" --input - <<'JSON'
{
  "required_status_checks": { "strict": false, "contexts": ["ci-required"] },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON

# A new high, critical or error-level CodeQL alert blocks the merge, and so does a missing
# CodeQL result. Dismissing a false positive under the Security tab unblocks it.
# Creating a ruleset twice makes two, so an existing one is updated instead.
echo "main: new high or critical CodeQL alerts block a merge"
ruleset=$(gh api "repos/$repo/rulesets" --jq '.[] | select(.name == "CodeQL on main") | .id')
if [ -n "$ruleset" ]; then
  method=PUT endpoint="repos/$repo/rulesets/$ruleset"
else
  method=POST endpoint="repos/$repo/rulesets"
fi
gh api --silent -X "$method" "$endpoint" --input - <<'JSON'
{
  "name": "CodeQL on main",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    {
      "type": "code_scanning",
      "parameters": {
        "code_scanning_tools": [
          {
            "tool": "CodeQL",
            "security_alerts_threshold": "high_or_higher",
            "alerts_threshold": "errors"
          }
        ]
      }
    }
  ]
}
JSON

# The scheduled jobs push to main there, so changes stay free. What this forbids is losing the
# history, which is the only backup of the record.
data=dsj1984/whatssettled-data
echo "$data main: no force-push or deletion"
ruleset=$(gh api "repos/$data/rulesets" --jq '.[] | select(.name == "Keep the history") | .id')
if [ -n "$ruleset" ]; then
  method=PUT endpoint="repos/$data/rulesets/$ruleset"
else
  method=POST endpoint="repos/$data/rulesets"
fi
gh api --silent -X "$method" "$endpoint" --input - <<'JSON'
{
  "name": "Keep the history",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [{ "type": "deletion" }, { "type": "non_fast_forward" }]
}
JSON

# The keys are secrets of this environment, so a workflow changed on another branch cannot read
# them. Their values are pasted by hand, see docs/environments.md.
for name in "$repo" "$data"; do
  echo "$name production: only main may use its secrets"
  gh api --silent -X PUT "repos/$name/environments/production" --input - <<'JSON'
{ "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
JSON
  policies="repos/$name/environments/production/deployment-branch-policies"
  if [ -z "$(gh api "$policies" --jq '.branch_policies[] | select(.name == "main") | .id')" ]; then
    gh api --silent -X POST "$policies" -f name=main
  fi
done

echo "Done: https://github.com/$repo/settings"
