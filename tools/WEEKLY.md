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

## 2. Every day: refresh 3–4 notes in `data/brief.json` (Worth knowing)

Keep the file's shape and keep about 12–14 `items` in all. Each item has `cat`, `g`, `head` (≤ 60 chars),
`hook` (1–2 sentences), `deep` (one paragraph on the surprising, human angle), `ask` (a question that
starts a real conversation), `src` ([name, url] pairs) and `updated` (the date it was written, YYYY-MM-DD).

- Pick 3–4 sections to refresh: those whose item has the oldest `updated` date first (rotation),
  but jump the queue for a section with major news since yesterday. Replace those items (one per section);
  leave every other item exactly as it is. Set each new item's `updated` to today, and set the file's
  `date` to today and `label` (e.g. "Mon, Dec 21").
- The page marks items with the newest `updated` date as New, so only today's items may carry today's date.
- Save effort: start from the section's usual outlet below (one page read), pick its most talk-worthy story
  from the last 1–3 days, then read at most one or two more pages for the human angle. About 3 page reads
  per note; never broad searching across the web.

| Section (`cat`, `g`) | Start here |
|---|---|
| Money (money), Energy (world) | Reuters, AP business |
| World (world) | BBC News, Reuters world |
| Politics (pol) | AP politics, Politico |
| New York (city) | Gothamist, THE CITY |
| Tech, Science, Health, Climate (sci) | The Verge or Ars Technica; Quanta or Science News; STAT; Inside Climate News or Carbon Brief |
| Books, Film, Stage, other culture (cult) | Lit Hub; Variety; Playbill |
| Sports (sport) | AP sports |
| Lives (life) | AP obituaries |

Paywalled sites (NYT, WSJ, The Athletic) often can't be read: use the free outlets. If an outlet
can't be read, use another from the same row. Written for a New Yorker who wants things worth talking
about with people, not just headlines.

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
- **First Monday of each month:** add an entry to `reviews` in `data/calls.json`: `date`, `score`
  (one sentence with the numbers from `live.json`: add calls vs S&P, cut calls vs S&P, model vs
  60/40), `learned` (2–4 lessons, each tied to specific calls, including sizing and changes of
  mind), and `changed` (what we did differently because of them). Read the previous reviews first
  and build on them: say when a lesson was confirmed or overturned, rather than starting fresh.
- Keep it ETF-only for actions (the reader can't trade single stocks). Stock names may appear
  as evidence. Present information and trade-offs, not confident advice.
- After editing, run `python3 tools/update_live.py` and validate both JSON files.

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
