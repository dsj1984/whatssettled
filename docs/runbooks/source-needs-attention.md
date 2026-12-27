# A source needs attention

Use this when an issue labeled `alert` says a source failed or was held.
Nothing is urgent: the source's last good data stays published with its date.

## Failed

The source could not be read, or needed more than 30 minutes. The next run tries again and closes the issue by
itself if it works. If the issue is still open after a day, open the source's
address in a browser. If it has moved, change the address in its manifest.

## Held

The source was read, and the result looked wrong. The issue says why. It is read again once a
day, and the issue closes by itself if the result is fine by then.

| Reason | What it means | What to do |
| --- | --- | --- |
| Unknown status words | The source uses a word we have no meaning for | Decide what it means, add it to the map in `packages/adapters/<id>/index.ts`, and add a fixture |
| The format changed | A field went missing or changed type | Repair the parser, raise `parserVersion`, and add the new response as a fixture |
| Items could not be read | Same, found while parsing | Same |
| Statuses changed, or records are missing, over the limit | A real mass update, or a broken read | See below |

To judge a mass change, look at what would be written:

```sh
pnpm ingest <id> --dry-run --force --data <checkout of the data repository>
```

Pick five of the listed changes and check them at the source. If they are real,
run the pipeline once with that source accepted:

```sh
pnpm ingest <id> --accept <id> --data <checkout of the data repository>
```

An unknown status word cannot be accepted, because there is no fact to record.

After two holds in a row the source is marked `degraded`. The next good run
clears that.

## After a parser fix

Check what the fix does to old data before merging:

```sh
pnpm replay <id> --data <checkout> --snapshots <copy of the raw snapshots>
```

It writes to a scratch folder and lists the versions that would differ. Once merged
with a raised `parserVersion`, the next run reads the source again, due or not.

The raw responses are in a private bucket. To run this without copying them,
start the **Replay** workflow in the data repository. It reads the bucket, uses
the code on `main` or on a branch you name, and changes nothing. It is also the
test that the saved responses can restore the records.
