# Style guide

This document owns how the product looks and reads. The reasons are in
[SPEC 6](design/SPEC.md#6-interface), and the mockups in `design/mockups/` show
the first design. The live site is the current one.

## Design language

A well-kept public record: calm, exact, readable. Nothing moves.

- Show a status as a mark with two or three words. Keep sentences for the problem's
  own page.
- Titles in lists, filters and menus are in ink. The link color is for links inside
  text, which are also underlined.
- Filters of a list are one bar: a button for each kind of filter, which names what is chosen
  and opens a menu that explains the choices. On a phone the menu is a sheet at the bottom.
- Every mark says what it means in a tooltip, by mouse, touch and keyboard
  (`src/scripts/tips.ts`). So no list links to a page that explains the marks.
- Group with space first, then a card or a panel. No heavy borders.
- The main site and the portal have the same header and footer. `apps/my/public/frame.css`
  has their look and `packages/core/src/frame.ts` the footer's links, for both. The header
  is plain text on the page, with one outlined button at the end: "My Portal" on the site, and
  "Sign in" or "Sign out" in the portal.
- A page in the menu has its menu name as its title, one sentence below it, and no small notes
  there (the owner, 2027-01-01).
- The footer is the logo and six links of one size, on one line on a desktop. On a phone the
  links stand in two rows of three. It has no license and no date (the owner, 2027-01-01), and
  repeats nothing from the menu of the main site (the owner's choices, 2026-12-31 and 2027-01-01).
- The footer rests at the bottom of the window when a page is shorter than it. On the home
  page a tall desktop window also shares its spare height between the parts (`--air`),
  and a shorter one takes a little out of every gap (`--snug`), so that all of it fits 1179 pixels.
- Only the agents at work on the home page move (`AtWork.astro`): the question changes every six
  seconds and dots circle the rings. One button stops both, and nothing moves for readers who ask
  for less motion. Anything else that moves for more than five seconds needs the same.
- A page shows where it belongs. A field or a problem has the color and the drawing of
  its area at the top. Pages about the site itself have neither.

Colors, fonts and widths are variables at the top of
`apps/site/src/styles/global.css`, with light and dark values. Use the variables
and never a literal color. Green, yellow and red are only
for the health of a source on `/sources`, which the owner asked for. They speak of our own
checks and never of a problem. Each has a shape of its own (disc, triangle, square) and its
name in words beside it. `LEVEL_OF` in `lib/source-health.ts` says which is which.

Color means the area of science, and nothing else. The logo has four of the six. `data-area` on an element gives it
`--area` for fills and `--area-ink` for text. Always put the name of the field or area
beside it. Never color a status, and never use these for the series of a chart
that is not about areas. `apps/site/src/lib/areas.ts` says which field is in which
area, and a test fails for a new field without one. The drawings come from
`apps/site/src/brand/patterns.ts`, through the same `icons` command as the logo.

- **Figtree** for everything but formulas.
- **STIX Two Math** for formulas.
- The system monospace font for Lean code.

Each font has a fallback stretched to its size, so nothing moves when the real one
arrives. A new font needs one too. The one that every page uses is preloaded in
`layouts/Shell.astro`.

Font files are in `apps/site/src/styles/fonts/`, with licenses in
`apps/site/public/licenses/`. Letters outside basic Latin, such as "ő", are in a
separate file that loads only on pages that use them. To fit the page weight budget,
`fonttools` cut Figtree to weights 400 to 700, and that second file to
`U+0100-017F,U+0218-021B`.

Three files hold part of STIX Two Math: `stix-two-math.woff2` the letters and signs of
most formulas, and `-signs` and `-letters` the rarer ones. The `unicode-range` of each in
`global.css` is what it was cut to, with `--layout-features='' --no-hinting` and without
the tables GPOS, GSUB, GDEF and DSIG. Most phones have no font for mathematics. Without
one a root sign is missing, limits land in the wrong place and ℂ reads as C. A page
loads only the files that its formulas need. A sign that none has comes from the device.

## Logo

Two circles, and the solid lens where they meet: two sources, and the part on which
they agree. The circles carry the colors of four areas. The name beside it is in
Figtree Bold.

- `apps/site/src/brand/mark.ts` holds the drawing. Everything else comes from it:
  `Logo` in the header, the icons in `public/` and the link preview pictures.
  After a change, run `pnpm --filter @whatssettled/site run icons` and commit the
  files it writes.
- `docs/brand/` has the logo with the name in color and in one color, for use outside
  the site.
- In color on a plain ground. On a ground with a color of its own, `drawPlainMark`
  draws it in one color. Do not turn, outline or animate it.
- This is the one place where several of the colors appear together and name no area.
- It never stands for a status, and no status icon has two circles.
- The 404 page shows it with one circle missing.
- Link preview pictures name the problem and what it asks, and never its status.

## Page layout

Every page about something is built the same way, whatever its field.

1. The band: area and field, any caution, the title, the question in one line, and the
   `DateLine`: when its sources were last read and when the page last changed. It says "read",
   not "checked", because nobody weighed the evidence that day.
2. `Answer`: "Where it stands", on glass. A reader who stops here has the answer. When a
   source answers a question on an entry page, its answer comes first and who says so
   below it. `lib/listed-answer.ts` knows where each source keeps its answer: give a new
   source a fact named "The answer", or a line there. The last line can be news: a date, one
   or two sentences and a source ([how](runbooks/news.md)).
3. Links to the sections, only on a page with four or more of them.
4. One `Section` for each thing the page has. Its name and a short note are on the left
   and stay in view, and what it holds is on the right. On a phone the name is on top.
5. `Related`: up to six other problems, each under the reason that it is there.
6. "About this page", always last: how to cite it, where its facts are from, when each of
   its sources was last read, and how to report an error.

A note says something that the name of the section does not. Leave it out otherwise. When
the whole site was last checked is on Sources, and not on other pages.

Add no notes about our own process, such as who wrote a text or that nobody has reviewed a
page. About says it once, and every problem page has "Report an error".

Leave out a section that has nothing to show, unless its absence is information. Keep the
order, which is in [SPEC 6.5](design/SPEC.md#65-pages). Do not draw a section by hand.

Inside a section, gray panels hold facts, white cards hold things that open, and plain text
is for reading. A long list shows its first few lines and folds the rest.

## Glass

The page fades out under the header as it scrolls (`.top::before`), so that no letters show
through its text. At the top of a page nothing is covered.

Glass is for what floats over the page: menus, search suggestions, the large search box and
the answer card. Nothing else is glass, so that it keeps its meaning.

- It is blur, a tint and a bright rim, all in `global.css` under "Glass". It has no script,
  and it does not move.
- The tint alone keeps text readable over whatever scrolls below. Do not make it thinner.
- An element with `backdrop-filter` becomes what everything inside it is placed by, and
  glass inside glass does not blur. So a bar that holds a menu has its blur on a layer.
- It turns solid when a reader asks for less transparency, and into plain borders in
  forced colors.
- Bending what is behind, as real glass does, was tried and left out. It works in one family
  of browsers only, and it made text behind the rim look broken.

## Status display

| Mark | Meaning |
| --- | --- |
| Filled disc | Yes, by someone other than the claimant |
| Outlined disc | Yes, by the claimant only |
| Dotted disc | No record found |
| Outlined disc with "!" | A problem was reported |
| Outlined disc with a bookmark | In lists only: a source calls it settled, and we hold no proof record |

The disc says who stands behind it, and the picture inside says what was done:
an eye for read by an expert, a screen for checked by computer, a hall for accepted
by the field. `apps/site/src/brand/status-icons.ts` holds the pictures, round like
the logo. A new picture is lines 1.6 wide on a square of 24, and has to be clear at
18 pixels.

- The filter has seven groups of statuses, in `lib/status-groups.ts`. A problem always
  shows its exact status. A new status needs a group.
- Every mark has its name in words beside it. Shape carries the meaning, not
  color.
- Never add marks up: no totals, percentages or progress bars. The exceptions, the
  rings, the bars under the fields on the home page and the answers on `/ai`, are in [SPEC 6.5](design/SPEC.md#65-pages).
- A ring (`Ring`) shows how many of the problems on this site are settled, in an area or a
  field. Say near it that it counts our problems, not a whole science, and that
  collections count in small groups. `RingNote` links to the explanation on
  field pages, and "How we count" on Progress. The solid part is
  settled, the striped part was settled recently, and the color is the area.
- The chart on `/progress` shows the same share through the years, in the color of the area.
  Pale is settled in a year that nobody recorded.
- Every ring has its own key beside it: `RingParts`, or one line in a row of rings
  (`RingRow`). The home page has no words about how we count, to stay calm.
- Always show the empty ones. What is missing is information.
- Headlines come from `packages/core`. Do not write one by hand.

## Components

These are in `apps/site/src/components/`.

| Component | Use it for |
| --- | --- |
| `RichText` | A sentence with links to its sources |
| `Inline` | Stored text that holds mathematics or code |
| `Logo` | The site's own mark. Hidden from screen readers, so the name goes beside it |
| `StatusIcon` | The icon of a status, as lists show it, with a tooltip. `plain` inside a link or a summary |
| `Mark`, `MarkKey` | The mark for one kind of check, with a tooltip, and the key to all four |
| `FieldsMenu` | The menu of every field in the header |
| `Picks` | A row of links to choose from |
| `Explorer` | A list of problems with search and filters. `src/explore/view.ts` draws it, in the build and in the browser |
| `DateLine` | When the sources of a page were last read. On a problem page, the one read longest ago counts. On a list, the last run of the site does |
| `WaitList` | Lines from the year a question was asked to the year it was answered |
| `WaitBars` | How many waits lasted each number of years |
| `MonthBars` | How many answers came in each month, in up to three parts |
| `Section` | Every section of a page: name and note, then content |
| `Answer` | "Where it stands", at the top of a page |
| `Related` | The last links of a page: problems worth reading next, grouped by the reason |
| `Timeline` | Dated events, newest first |
| `StatementDetail` | Everything on record about one part |
| `ClaimTable` | The nine dimensions of one claim |
| `FormalStatement` | Lean code with its source, license and version |
| `Explanation` | A plain-language explanation, with a note when it is out of date |
| `Collection` | The text that all entries of a collection share, where a page has no explanation |

View models in `apps/site/src/lib/` decide what a page says. Templates only lay
it out, so wording is tested without a browser.

## Voice

- Say who and when: "OpenAI published a proof on Dec 19, 2026."
- Describe the evidence, not the truth: "independently computer-checked", never
  "confirmed true".
- Say what is missing as plainly as what is there.
- No exclamation marks, no "breakthrough", no talk of labs racing.
- Buttons and links say what they do: "Report an error".
- Links to other sites open in a new tab, and links within the site do not (the owner,
  2026-12-27). `src/middleware.ts` does this for every page and tells screen readers, so
  write a plain link.
- American spelling. Dates read "Dec 19, 2026".

## Plain-language explanations

The rules are in [SPEC 6.7](design/SPEC.md#67-rules-for-plain-language-text).
`packages/explain/prompts/` puts them to the model, and
`packages/explain/src/lint.ts` enforces the ones that code can check. Change all
three together. One-line questions follow the same rules, in
`prompts/question.md` and `prompts/question-check.md`.

The entries of a collection, such as planets, share one text in
`apps/site/src/lib/collection-text.ts`. It has to be true of every entry, settled or
not, so it names no result. For health and
genes it says how the evidence is judged, never what a patient should do. A new
collection needs a text.

## Accessibility

- The target is WCAG 2.2 AA. No problem in axe at 390 and 1280 pixels, in light and dark.
- Nothing scrolls sideways at 320 pixels, also with the text spacing of WCAG 1.4.12.
- A `table.stack` and each part of it has its ARIA role. On phones it is laid out as
  blocks, and some browsers then stop treating it as a table.
- Everything works from the keyboard, and the first Tab offers a skip link.
- Everything except live search works without JavaScript.
- Nothing scrolls sideways except Lean code, inside its own focusable box, and on phones
  the rows of filters, where the keyboard brings each link into sight.
- Mathematics is MathML, so screen readers can read it.
