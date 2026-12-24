# Web routes and API

This document owns the list of public URLs. Published URLs are a commitment, so
add one deliberately.

## Pages

Every page is a file made at build time. Addresses have no trailing slash and
no `.html`. Page files are in `apps/site/src/pages/`.

| Address | Shows |
| --- | --- |
| `/` | Search, latest disagreements, recent changes |
| `/search?q=` | Search results. Needs JavaScript; links to `/browse` without it |
| `/p/{id}-{slug}` | One problem, all levels of detail |
| `/browse` | Problems by field, by status and with a prize |
| `/browse/field/{field}` | Problems in a field, such as `mathematics/number-theory` |
| `/browse/status/{status}` | Problems with a headline, such as `disputed` |
| `/disagreements` | Where sources differ |
| `/disagreements/reason/{reason}` | The same, for one kind of disagreement |
| `/disagreements/source/{source}` | The same, for one source |
| `/how-it-works` | Methods, marks and headline rules |
| `/how-it-works/corrections` | Every correction, newest first |
| `/sources` | What we read, when, and under which license |
| `/api` | How to use the data from a program |
| `/about` | Who runs the site |

Lists hold 50 entries. Later pages add a number: `/browse/status/open/2`. A field or
reason with no entries has no page. A status always has one.

`/sitemap.xml` and `/robots.txt` are also built. `/data/problem-paths.json` is
internal to the Worker and may change.

### Anchors on a problem page

| Anchor | Leads to |
| --- | --- |
| `#S70` | A statement, by its ID |
| `#parts` | The list of parts, on a problem with several |
| `#all` | The detail, with every section open |
| `#expert` | The detail, with sections closed |
| `#from-P90` | A line saying that P90 was merged into this problem |

## API

_To fill in: each endpoint, its version, limits and response shape, or a link to
the generated reference._

## Redirects

The ID is the permanent part of a problem's address. The Worker sends `/p/P7`,
`/p/p7` and any old slug to the current address, and a merged problem to the one
that replaced it. IDs are never reused.

The other domains redirect to `whatssettled.com` and keep the path and query.
See `apps/redirects`.
