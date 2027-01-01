# Credentials and backups

## Replace a credential

Do this at once when a key may have leaked. Make the new one first, so nothing stops:

1. Make a new key at the vendor. For Cloudflare use the same template and limits as in
   [Environments](../environments.md#variables-and-secrets).
2. Paste it over the old secret of the environment `production`. `CLOUDFLARE_API_TOKEN` is in
   both repositories: [code](https://github.com/dsj1984/whatssettled/settings/environments) and
   [data](https://github.com/dsj1984/whatssettled-data/settings/environments). The
   Anthropic key is in the data repository only.
3. Check it. For Cloudflare, run the
   [Deploy workflow](https://github.com/dsj1984/whatssettled/actions/workflows/deploy.yml),
   and then [Run](https://github.com/dsj1984/whatssettled-data/actions/workflows/run.yml),
   which uses the other copy.
4. Revoke the old one at the vendor, and look there at what it was used for.

## Where the backups are

| What | Where | If it is lost |
| --- | --- | --- |
| The record, and every earlier state of it | Git history of `whatssettled-data`, on GitHub and in every clone | Push a clone |
| Raw responses of the sources | The private bucket `whatssettled-data` | Nothing on the site changes. New ones come with the next runs |
| Volunteers' accounts and work | The private bucket `whatssettled-my-backups`, one folder for each of the last 28 days. Cloudflare can also go back 30 days by itself, but only with code that we have not written | See [below](#put-back-volunteers-work) |
| The site | Built from the two repositories | Run the Deploy workflow |

To test that the record can be made again from the raw responses, start the
[Replay workflow](https://github.com/dsj1984/whatssettled-data/actions/workflows/replay.yml).
It changes nothing and lists what differs. Do it after a large change to the pipeline.

The [Backup workflow](https://github.com/dsj1984/whatssettled/actions/workflows/backup.yml)
puts the newest copy of the volunteers' work into an empty database on the runner, once a month,
and fails if that does not work.

To take back bad data, see [Deploy and roll back](deploy-and-roll-back.md#roll-back).

## Put back volunteers' work

The old data stays where it is, so this can be undone.

1. Pick a day, such as the last one before the damage.
2. In `apps/my/wrangler.jsonc`, change `DESK_NAME` to a name that was never used, such as
   `desk-2`, and add `"RESTORE": "2027-01-31"` with that day. Set `OPEN` to `no`, because a
   desk that somebody has signed in to takes no copy. Merge it.
3. At 17 minutes past the hour the copy is put back. Look at
   [health.json](https://my.whatssettled.com/health.json), which then counts the jobs again.
4. Set `OPEN` to `yes` and remove `RESTORE`. People have to sign in again. Their connected apps
   go on.

To undo it, change `DESK_NAME` back.

## Save rescued work

A job that could not save to `main` leaves its commit on a branch `rescue/<run>` in the data
repository. Another job changed the same lines meanwhile. In a clone:

```sh
git fetch origin && git switch main && git pull
git merge --squash origin/rescue/<run>
```

Where both sides changed a file in `state/`, keep the lines of both, because each is money
spent. Then run `pnpm run build:db` as in
[Roll back](deploy-and-roll-back.md#roll-back), commit, push, and delete the branch.
