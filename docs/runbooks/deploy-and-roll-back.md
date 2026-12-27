# Deploy and roll back

## Deploy

Merging to `main` deploys. To deploy again without a merge, open
[the Deploy workflow](https://github.com/dsj1984/whatssettled/actions/workflows/deploy.yml)
and choose **Run workflow**.

After each deploy the workflow asks the live site a few questions. If the
answers are wrong it puts the previous version back and the run fails.

## Roll back

Revert the cause first, or the next data run will publish it again:

- **Bad code:** revert the pull request on GitHub and merge the revert.
- **Bad data:** revert the commit in `whatssettled-data`, but keep the numbers of pages in
  `ids/` and the record of money spent in `state/`. Check that a site can be built from the
  result, push it, then run the Deploy workflow:

  ```sh
  # in whatssettled-data
  git revert --no-commit <commit>
  git restore --staged --worktree --source=HEAD -- ids state
  # in whatssettled
  pnpm run build:db ../whatssettled-data /tmp/check.sqlite
  ```

If the site must be fixed before that finishes, open
[the Roll back workflow](https://github.com/dsj1984/whatssettled/actions/workflows/rollback.yml)
and choose **Run workflow**. It works from a phone. Leave the version empty to
go back one, or paste a version ID from the Cloudflare dashboard, on the Worker's
**Deployments** tab. The next deploy replaces it.

A roll back does not touch the files under `/downloads/`. The next deploy replaces
the latest ones. The copy of the month stays, so if bad data got into it, delete
that folder in the bucket `whatssettled-downloads` and deploy again.

## Check that it worked

```sh
node apps/site/scripts/smoke.ts <site address>
```

`<site address>/data/build.json` names the code and data commits being served.
