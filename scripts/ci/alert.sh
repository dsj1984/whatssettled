#!/usr/bin/env bash
# Keeps one open GitHub issue per problem. GitHub emails the owner about it.
#
#   alert.sh raise "<title>" "<details>"   opens the issue, or does nothing if it is open
#   alert.sh clear "<title>"               closes it once the problem is gone
#
# Needs GH_TOKEN with issues: write, and GH_REPO.
set -euo pipefail

action="${1:?raise or clear}"
title="${2:?title}"

# The listing is exact, unlike search, which can lag behind a new issue.
number="$(gh issue list --label alert --state open --limit 200 --json number,title |
  jq -r --arg title "$title" 'map(select(.title == $title))[0].number // empty')"

case "$action" in
  raise)
    if [ -n "$number" ]; then
      echo "Already open: #$number"
    else
      gh label create alert --color B60205 --description "Something needs attention" --force
      gh issue create --title "$title" --label alert --body "${3:?details}"
    fi
    ;;
  clear)
    if [ -n "$number" ]; then
      gh issue close "$number" --comment "This works again."
    fi
    ;;
  *)
    echo "usage: alert.sh raise|clear <title> [details]" >&2
    exit 2
    ;;
esac
