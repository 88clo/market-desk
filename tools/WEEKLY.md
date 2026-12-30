# Daily update (every morning)

Every day: step 2 (3–4 new notes). Mondays only: step 1 as well (last week's log entry).

Data files drive the home page. The page (on GitHub Pages and on claude.ai) reads them
from raw.githubusercontent.com, so **only these files change** — never edit index.html.

## 1. Mondays only: add last week to `data/weekly.json`

If `data/weekly.json` already has an entry for that week (same `week`), leave it as it is and skip to step 2.
Otherwise append one object for the week that just ended (Monday's date as `week`, e.g. "2026-12-14"):

```json
{
 "week": "YYYY-MM-DD",
 "spx_wk": -1.2,
 "news": {"head": "≤ 60 chars", "why": "1–2 sentences, facts only", "src": [["Outlet, date", "https://real-url"]]},
 "market": {"sym": "NVDA", "name": "Nvidia", "head": "≤ 55 chars, don't repeat name or %",
            "why": "1–2 sentences", "close": 123.45, "close_date": "YYYY-MM-DD", "wk": -12.3},
 "surprise": {"sym": "USO", "name": "US oil (USO)", "wk": -7.0, "close": 128.87, "close_date": "2026-12-11", "tag": "≤ 28 chars, e.g. Fell as war fears eased",
              "head": "one line",
              "summary": "one concise paragraph (2–4 sentences): what moved, why it was surprising, the main reason, and what it tells us",
              "src": [["Outlet, date", "https://real-url"]]},
 "verdict": null
}
```

- **news**: the single most consequential story of the week, anywhere (not necessarily markets).
- **market**: the most *important* move (biggest consequence for the market), from big stocks and major ETFs.
- **surprise**: the most *unexpected* move — one that ran against the week's story — and what it reveals.
  Write one concise paragraph a non-expert understands in one read: lead with the move, name the main reason, end with what it tells us. No hedged lists of equal causes. Research the actual cause
  (news, earnings, data) before writing; if no news drove it, say so plainly and say what the move lines up with.
  Pick a different name than `market`, and prefer variety across weeks (sectors, countries, bonds, gold, oil, crypto).
- Compute `spx_wk`, `wk` and `close` from Yahoo daily closes (Friday close vs previous Friday close):
  `https://query1.finance.yahoo.com/v8/finance/chart/<SYM>?range=1mo&interval=1d`.
  Universe to scan: NVDA MSFT AAPL GOOGL AMZN META AVGO TSLA BRK-B JPM LLY V WMT ORCL XOM MA NFLX COST UNH PLTR AMD JNJ HD BAC ABBV MU, and QQQ IWM SMH XBI XLP XLE XLF XLV TLT GLD USO EWJ EEM BTC-USD.
- Leave `verdict` null. Verdicts are filled at year-end with the owner ({"call": "Mattered"|"Faded"|"Mixed", "note": "..."}).

## 2. Every day: refresh exactly 3–4 notes in `data/brief.json` (Worth knowing)

**Who it's for:** a sharp, well-read, high-achieving reader (think a CEO or a top investor) who wants
things worth raising over a good dinner. It does not have to be business. It has to feel highbrow and
meaningful: a story that changes how you see the world, a real breakthrough, a big idea, a cultural moment
people of substance are discussing, a consequential decision or a remarkable life. The test: would a
thoughtful, accomplished person find it interesting and want to talk about it? Skip small local color,
festivals and novelty events, celebrity gossip, quirky surveys, routine game results, crime blotter and
service pieces. Inside each section, pick the most significant or intellectually interesting story (for
Sports: a historic feat, the money and power behind the game, or a story that says something larger; for
Film/Stage/Books: an important work, a major artistic or industry shift, or a cultural moment; for
New York: what is shaping the city — its economy, architecture, institutions, big decisions; for Science:
genuine discoveries, not lifestyle studies).

Each item has `cat`, `g`, `head` (≤ 60 chars), `hook` (1–2 sentences), `deep` (one paragraph: why it
matters, the non-obvious angle, what to watch), `ask` (a question that starts a real conversation),
`src` ([name, url] pairs) and `updated` (YYYY-MM-DD). Keep the file's shape and every section in it.

**Follow these steps in order. Do not skip the check.**

1. Run `python3 tools/check_brief.py plan`. It prints the 4 oldest sections (the default picks) and the
   date of every note. You may swap at most one pick for a section with truly major news since yesterday.
   Write down your 3–4 picks before reading any news.
2. For each pick only: read the section's usual outlet below (one page), choose its most consequential
   story from the last 1–3 days, then read at most two more pages (the original source, a second outlet).
   About 3 page reads per note. No broad web searching. Never research a section you did not pick.
3. Replace only those 3–4 items, one per section, with `updated` set to today. Leave every other item
   byte-for-byte unchanged, including its `updated` date. Set the file's `date` and `label` to today.
4. Run `python3 tools/check_brief.py verify`. It compares with the last committed version and fails if
   more than 4 notes changed, if an unchanged note's date moved, or if a section disappeared. If it fails,
   fix the file; do not commit until it passes.

| Section (`cat`, `g`) | Start here (free to read) |
|---|---|
| Money (money) | Reuters business, AP business, CNBC |
| Energy (world) | Reuters energy, AP business |
| World (world) | Reuters world, AP world, BBC News |
| Politics (pol) | AP politics, Politico, Axios |
| New York (city) | THE CITY, Gothamist (city economy, policy, real estate) |
| Tech (sci) | Reuters technology, The Verge, Ars Technica |
| Science, Health (sci) | STAT, Science News, Quanta |
| Climate (sci) | Inside Climate News, Carbon Brief, Reuters sustainability |
| Books, Film, Stage, other culture (cult) | Variety, The Hollywood Reporter, Playbill, Lit Hub |
| Sports (sport) | AP sports, ESPN, Sportico (business of sport) |
| Lives (life) | AP obituaries |

Use the outlets in the table. If an outlet can't be read, use another from the same row; only then a
different well-known news outlet, and say which in `src`. Paywalled sites (NYT, WSJ, FT, Bloomberg,
The Athletic) usually can't be read. Wikipedia, press-release reposts and aggregator sites are not
sources; link the original reporting or the primary document instead.

## 2b. The dashboards' "Act now" calls (`data/views.json`, `data/calls.json`)

Prices and scores update by themselves (`tools/update_live.py`, run by GitHub Actions).
You keep the views honest and the record growing:

- **Mondays:** reread `data/views.json` against `data/live.json` and the week's news. Change the
  headline, stage, actions, scenarios or watch list only when the evidence changed, and say so in
  one plain sentence. Set `date` and `prices` to today and the last close.
- **Whenever a view changes** (an ETF added, cut or exited, a weight changed): add a new dated
  entry to `calls` in `data/calls.json` (`date`, `sym`, `side` add/cut, `what`, `why`), and if the
  model portfolio changed, add a new entry to `portfolios` (new `id`, `date`, `weights` summing to 100,
  same benchmark). **Never edit or delete a past call or portfolio**: the record is how we learn.
- **Mondays, also:** refresh the forward-looking parts of `data/views.json`: `winners.candidates` (stage,
  conviction, setup, proves right/wrong), `winners.not_now`, `groups` (view, best, avoid per ETF group),
  `holdings` (why, risk, add/reduce signals), `sleeves` (stance, why, what would change it), `forward`
  (latest FactSet Earnings Insight numbers), `stage_lessons` if the stage table changed, and on the Downturn page `is_low` (evidence for and against the low, and what would settle it), `different` and `rebound_view` (history vs this time, with fundamental reasons). Signals to add or reduce must be fundamental (estimates, guidance, policy, spreads); price trend is only a risk check. Every number
  must come from a source you read or from `data/live.json` / `data/history.json`; add new sources to `sources`.
- **Mondays, also:** for the 5 S&P 500 stocks with the biggest 1-month moves (up or down) in `data/live.json`,
  read one news source on why, and add a one-sentence note to `recent` in `data/drivers.json`
  (`{"SYM": {"date": "Mon D", "text": "..."}}`). Say what was expected as well as what happened.
- **Monthly, with the review:** re-score `scorecard` in data/views.json (each theme +1/0/−1 on earnings, price, policy, crowding, with the reason and numbers). The growth model's goal is to beat VOO; any change to its weights is a new dated portfolio and calls, never an edit. Keep at most four AI-linked funds and at most 40% of the weight in them (the owner's ceiling, set Dec 30, 2026). The model is ten funds, the same ten and weights as the owner's private holdings dashboard (its added-funds list carries the target weights). Every holding needs our own two-year middle case (views.json `mid`: ours, the dashboard formula's, VOO's) above VOO's, or, for a fund already held at a gain, close to it; weights follow conviction, no fund above 15%. Never put the owner's holdings, gains or trades in this repo.
- **First Monday of each month:** add an entry to `reviews` in `data/calls.json`: `date`, `score`
  (one sentence with the numbers from `live.json`: add calls vs S&P, cut calls vs S&P, model vs
  60/40), `learned` (2–4 lessons, each tied to specific calls, including sizing and changes of
  mind), and `changed` (what we did differently because of them). Read the previous reviews first
  and build on them: say when a lesson was confirmed or overturned, rather than starting fresh.
- Keep it ETF-only for actions (the reader can't trade single stocks). Stock names may appear
  as evidence. Present information and trade-offs, not confident advice.
- After editing, run `python3 tools/update_live.py` and validate both JSON files.

## 2c. The learning ledger (`data/ledger.json`, shown on the Lessons page and in every dashboard's strip)

The point is to compound what we learn instead of writing a fresh, inconsistent view each month.

**Everything sits on one framework** (`framework` in the file): six `areas` of the universe (market,
stocks, sectors, world, rates, real) × four `drivers` of returns (earnings, expect, policy, shock), plus
five `process` decisions (select, size, time, hedge, calibrate). Every new lesson needs `area`, `driver`,
`process` and a `short` title (≤ 40 chars); every new forecast and event needs `area` and `driver`.
Do not add areas or drivers casually: the point is a stable map. When the monthly review adds forecasts,
aim some at the blind spots the Lessons page lists (cells with no lesson), so the map fills in over time.
A new lesson that restates an existing one in the same cell is not new: log it as evidence on that lesson.
**Never edit or delete a past forecast, event or lesson's wording.** Add, resolve and log only.

- **Whenever a view sets a dated, checkable expectation** (a new headline, stage call, candidate or
  scenario in `data/views.json`), add it to `forecasts`: `id`, `date`, `src` (which dashboard), `claim`
  (one plain sentence), `resolve` (YYYY-MM-DD), `check` (`{"type":"spx","start":<S&P close>,"target":<%>}`,
  `{"type":"spx_floor","level":<index level>}`, `{"type":"pair","a":"SYM","b":"SYM","start_date":"YYYY-MM-DD"}`
  meaning a beats b, or `{"type":"manual"}`), `status` "open". tools/update_live.py scores price checks daily.
- **Mondays:** add the next two weeks' scheduled market events to `events.items` (`date`, `event`,
  `expected` with a stated percentage where possible, `p`, `p_stated`, `result` "open"); resolve last
  week's (`result` "right" or "wrong", `what` = what happened, `src`); and add any big unscheduled event
  that moved markets as `result` "unforecast". This keeps the calibration chart honest.
- **First Monday of each month:** (1) resolve every forecast past its `resolve` date: set `status` to
  "right", "wrong" or "mixed" and add `outcome` (one sentence with the number) and `resolved` (date);
  (2) for each lesson, if the month's evidence bears on it, append to its `log` `{"date", "note"}`; set
  `status` "confirmed" once it has held in three different months, "overturned" when the evidence clearly
  goes against it (say why in the log); (3) add genuinely new lessons, tied to specific calls or forecasts;
  (4) read the last review before writing the new one in calls.json, and say which lessons it builds on.
- **Quarter and year scorecards** ("What worked, period by period" on the Lessons page) are computed by
  tools/update_live.py with a noise filter; nothing to write by hand. In the monthly review, when a
  lesson's evidence comes from that table, cite the period and fund (e.g. "Q4 2026: CIBR +20 vs S&P").
- **Each January (and once a year ends):** add the year to `years` in data/ledger.json: `head` (a few words)
  and 4-5 `points`, each one plain sentence with the numbers from the year's "clear moves" (history.json
  periods.y), ending with one "Takeaway: ..." line. Keep earlier years unchanged.
- **Each January:** add a `reviews` entry for the year just ended (`year`, `date`, `covers`, `start` = what
  we expected, `right`, `surprised`, `carry` = what we take forward), from the forecasts and lessons.

## 3. Rules

- Notes: stories from the past 1–3 days. Weekly log: the week it covers.
- Every fact from a source you actually read; no invented URLs.
- (Old rule kept for the log:) stories from the past 7–10 days; every fact from a source you actually read; no invented URLs.
- US election results (seats, winners, control) only from the AP results tool, with its as-of time; never state who controls a chamber.
- Political topics: neutral, no opinions.
- Run `python3 tools/update_prices.py` after editing (it adds current prices for the new symbols),
  then validate both JSON files with `python3 -m json.tool`.
- Commit as `88clo <88clo@users.noreply.github.com>`, message "Daily update: <date>" (add "+ weekly log" on Mondays),
  ending with the attribution lines, and push to `main`.
- Never commit `sources/`. Never add other claude.ai chat links.

## Last step, every day: refresh the claude.ai copy of the hub

The claude.ai copy can't load live data, so it shows what is built in. After committing:
1. `python3 tools/build_hub.py /tmp/market-desk-hub.html` (also refreshes the built-in data in index.html; commit that too).
2. Get the current version of artifact `0ffde6da-7b36-47d7-a975-440140c8b050` (get_artifact), then upload
   `/tmp/market-desk-hub.html` as `index.html` with publish_files, passing that version as base_version.
   If the tool isn't available in the run, skip this step and say so in the summary.
3. The three dashboards have claude.ai copies too. Run `python3 tools/build_artifacts.py /home/claude/pub`
   (writes spx.html, downturn.html, etf.html with today's data built in; the scheduled task supplies the
   MD_ETF_CHAT setting), then for each, get_artifact and publish_files with base_version = its current
   version: spx.html -> 8ca3e439-4c17-4710-8066-5a2718dcdb9b, downturn.html -> 6fd802f2-e051-4fb3-8c6e-8a6976d20952,
   etf.html -> cb4d69ad-3ec2-4ac8-a8e1-2249d63e52b0, lessons.html -> 09692fd4-743a-4649-993f-ea765482d345, each as `index.html`. If a copy's current version was not
   made by this daily update (someone edited it in claude.ai), skip that copy and say so in the summary.

### 2d. The view framework and monthly checkpoints

Every holding in the growth model answers six questions in data/views.json `holdings`: `priced` (what the price assumes, in numbers), `edge` (where we differ and why; no edge, no position), `signposts` (2+ dated, checkable events, each with `good` and `bad`), `trim` (wrong if), `vs` (why this fund beats its rival), and the checkpoint grade, which update_live.py computes into live.json `checks`.

- **Daily:** run `python3 tools/check_views.py`. It fails on a missing field, an overdue signpost, a met/missed mark without a note, or a holding with no signpost due in the next 90 days. Fix before committing.
- **When a signpost's date passes:** set `status` to `met` or `missed` and write a one-line `note` with the number and its source (for example "TSMC guided 2027 capex $52bn vs $48bn in 2026 (Reuters, Jan 15)"). Never change `good`/`bad` after the fact.
- **Each new signpost** replaces a resolved one so every holding keeps one due within 90 days. Signposts are forward events (results, data releases, policy decisions), never past returns.
- **Checkpoints** (views.json `checkpoints.dates`): update_live.py freezes a snapshot into data/checkpoints.json the first run on or after each date. Never edit snapshots. Wrong direction at two checkpoints in a row, or a "wrong if" result, means a new dated portfolio that cuts the position.
- **The 2027 record** (views.json `checkpoints.book_start` = 2026-12-31): update_live.py chains every dated portfolio from that date against VOO into live.json `checks.book`. Never edit book_start or a past portfolio; a change is a new dated portfolio. On Dec 31, 2027, resolve the ledger forecast beat-voo-2027 from `checks.book.rel`.
- **21+ holdings:** every fund in the model must hold at least 21 distinct companies (count swaps of one company once). Record the count as `n` on each holding.
- **Shadows** (calls.json `shadows`): rival funds and the watch list, tracked from the same date. If either beats the model by more than the noise band for two checkpoints, say so in the review and re-score the scorecard.

- **Home page pictures:** the three dashboard cards on the home page (S&P path, stage gauge, model portfolio) are drawn from the `CARDS` block that `tools/build_hub.py` writes from prices.json, live.json, calls.json and views.json. Never hand-edit them: whenever a dashboard, prices or the model portfolio changes, run build_hub.py and update the claude.ai hub copy too.

### 2e. Living theses and the monthly review (1st of each month)

- data/theses.json keeps every version of each holding's thesis (`tools/thesis.py`). Version 1 was frozen for the Dec 31, 2026 start. Never edit or delete a past version.
- **On the 1st of each month** (and on any signpost date): mark signposts met or missed with a sourced note, then write *proposals* only. A proposal may cite (a) a signpost result or a new hard fact, or (b) a price move beyond 1.5x the fund's normal 20-day gap against VOO, saying what the price is telling us. Price alone never decides.
- **Nothing changes without the owner's approval.** After approval: update the holding in views.json, run `python3 tools/thesis.py change SYM "evidence" --trigger evidence|price|exit|entry`, and add a new dated portfolio in calls.json if weights change. update_live.py then flags changes made right after a big price move ("chasing?") and tracks whether each change helped.
- The December 2027 review judges each version over its own dates: return vs VOO beyond noise, assumptions met, and the four-way verdict (right for the right reasons, right but lucky, wrong though the thesis held, wrong).
