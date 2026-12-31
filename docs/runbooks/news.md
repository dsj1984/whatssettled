# News on well-known questions

Use this to add, correct or remove the dated line under "Where it stands".

Each line is one row in `records/news/all.ndjson` of the data repository, one for each
problem. Nothing writes them by itself. The page shows it after the next publish.

- **Add one** only if it changes what a reader should know: a claimed answer, a strong
  result against one, or a first sign of one. A repeat of a known result is not news.
- **Read the source first.** Say what it says and no more, in one or two short sentences,
  and end with what it leaves open if that is easy to miss.
- **`dated`** is the day it was announced or published. `source_title` is who says it.
- **Newer news** replaces the row. The old one stays in the history of the file.
- **A claimed proof** of a listed statement is a claim, not news, if a source we read lists
  it. Use [Matches](matches.md#attach-a-claim-to-a-problem), so that its checks show too.
  Otherwise add it as news, and say that it is a claim. A page with news says "Listed as
  open", not "We know of no claimed proof".
- Pages about medicine never show news, because a new result there can be taken as advice.
