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
 "surprise": {"sym": "USO", "name": "US oil (USO)", "wk": -7.0, "tag": "≤ 28 chars, e.g. Fell as war fears eased",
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
