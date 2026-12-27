# Credentials and backups

## Replace a credential

Do this at once when a key may have leaked. Make the new one first, so nothing stops:

1. Make a new key at the vendor. For Cloudflare use the same template and limits as in
   [Environments](../environments.md#variables-and-secrets).
2. Paste it over the old secret. `CLOUDFLARE_API_TOKEN` is in both repositories:
   [code](https://github.com/dsj1984/whatssettled/settings/secrets/actions) and
   [data](https://github.com/dsj1984/whatssettled-data/settings/secrets/actions). The two
   Anthropic keys are in the data repository only.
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
| The site | Built from the two repositories | Run the Deploy workflow |

To test that the record can be made again from the raw responses, start the
[Replay workflow](https://github.com/dsj1984/whatssettled-data/actions/workflows/replay.yml).
It changes nothing and lists what differs. Do it after a large change to the pipeline.

To take back bad data, see [Deploy and roll back](deploy-and-roll-back.md#roll-back).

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
