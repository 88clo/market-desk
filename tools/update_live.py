"""Daily market snapshot for the three dashboards.

Writes data/live.json: per-symbol returns and trend stats for every S&P 500 stock and a
broad ETF universe, market gauges (drawdown, value vs growth, breadth), and the running
performance of every dated call in data/calls.json. Run after the US close.
"""
import json, os, sys, time, datetime as dt, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

NY = dt.timezone(dt.timedelta(hours=-5))
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

ETF = {
 # broad and style
 'SPY': 'S&P 500', 'RSP': 'S&P 500 equal weight', 'QQQ': 'Nasdaq 100', 'IWM': 'Small caps', 'MDY': 'Mid caps',
 'IVE': 'S&P 500 value', 'IVW': 'S&P 500 growth', 'MTUM': 'Momentum', 'QUAL': 'Quality', 'USMV': 'Low volatility',
 # sectors
 'XLK': 'Tech', 'XLF': 'Financials', 'XLV': 'Health care', 'XLE': 'Energy', 'XLI': 'Industrials',
 'XLY': 'Consumer discretionary', 'XLP': 'Consumer staples', 'XLU': 'Utilities', 'XLB': 'Materials',
 'XLRE': 'Real estate', 'XLC': 'Communications',
 # industries and themes
 'SMH': 'Chips', 'IGV': 'Software', 'XBI': 'Biotech (small)', 'IBB': 'Biotech (large)', 'IHI': 'Medical devices',
 'ITA': 'Aerospace & defense', 'PAVE': 'US infrastructure', 'GRID': 'Power grid', 'IFRA': 'Infrastructure (US)',
 'IYT': 'Transports', 'KRE': 'Regional banks', 'ITB': 'Homebuilders', 'XME': 'Metals & mining',
 'COPX': 'Copper miners', 'URA': 'Uranium', 'NLR': 'Nuclear power', 'GDX': 'Gold miners',
 'TOLZ': 'Global infrastructure', 'MLPX': 'Pipelines', 'VNQ': 'REITs', 'SRVR': 'Data-center & tower REITs',
 'XAR': 'Aerospace (equal weight)', 'BOTZ': 'Robotics & AI', 'CIBR': 'Cybersecurity',
 # countries
 'EWJ': 'Japan', 'EWG': 'Germany', 'EWU': 'UK', 'EWZ': 'Brazil', 'INDA': 'India', 'MCHI': 'China',
 'EWT': 'Taiwan', 'EWY': 'South Korea', 'EWW': 'Mexico', 'EWC': 'Canada', 'VEA': 'Developed ex-US', 'VWO': 'Emerging markets',
 # real assets, bonds, diversifiers
 'GLD': 'Gold', 'SLV': 'Silver', 'USO': 'US oil', 'DBC': 'Commodities', 'CPER': 'Copper',
 'TLT': 'Long Treasuries', 'IEF': '7-10y Treasuries', 'SHY': 'Short Treasuries', 'TIP': 'TIPS', 'MBB': 'Mortgage bonds',
 'HYG': 'High-yield bonds', 'LQD': 'Corporate bonds', 'DBMF': 'Managed futures', 'IBIT': 'Bitcoin',
}
EXTRA = ['^VIX', '^TNX', '^GSPC']


def fetch(sym, rng='1y', tries=3):
    url = 'https://query1.finance.yahoo.com/v8/finance/chart/%s?range=%s&interval=1d' % (urllib.parse.quote(sym.replace('.', '-')), rng)
    for k in range(tries):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30))
            r = r['chart']['result'][0]
            c = r['indicators']['quote'][0]['close']
            pts = [(dt.datetime.fromtimestamp(t, dt.timezone.utc).astimezone(NY).date().isoformat(), v)
                   for t, v in zip(r['timestamp'], c) if v is not None]
            last = r['meta'].get('regularMarketPrice')
            if last and pts:
                pts[-1] = (pts[-1][0], last)
            return pts
        except Exception as e:
            if k == tries - 1:
                print('fail', sym, e, file=sys.stderr)
            time.sleep(1 + k)
    return None


def stats(p):
    v = [x[1] for x in p]; d = [x[0] for x in p]; last = v[-1]
    def back(n):
        return v[-1 - n] if len(v) > n else v[0]
    def chg(a):
        return round((last / a - 1) * 100, 1) if a else None
    y0 = [x for x in p if x[0] < d[-1][:4] + '-01-01']
    ma50 = sum(v[-50:]) / min(50, len(v)); ma200 = sum(v[-200:]) / min(200, len(v))
    hi = max(v)
    return {'p': round(last, 2), 'w1': chg(back(5)), 'm1': chg(back(21)), 'm3': chg(back(63)), 'm6': chg(back(126)),
            'ytd': chg(y0[-1][1]) if y0 else None, 'y1': chg(v[0]),
            'off': round((last / hi - 1) * 100, 1), 'v200': round((last / ma200 - 1) * 100, 1),
            'up': 1 if last > ma200 and ma50 > ma200 else 0}


def main():
    D = json.load(open(os.path.join(ROOT, 'data', 'spx_names.json')))  # [[sym, name, sector], ...]
    stocks = [s for s, _, _ in D]
    syms = stocks + list(ETF) + EXTRA
    with ThreadPoolExecutor(8) as ex:
        hist = dict(zip(syms, ex.map(fetch, syms)))
    ok = {s: h for s, h in hist.items() if h and len(h) > 30}
    print('fetched', len(ok), 'of', len(syms))
    S = {s: stats(ok[s]) for s in stocks if s in ok}
    E = {s: dict(stats(ok[s]), n=ETF[s]) for s in ETF if s in ok}
    spx = ok['^GSPC']; v = [x[1] for x in spx]
    hi = max(v); hi_d = spx[v.index(hi)][0]
    def rel(a, b, n):
        A, B = ok[a], ok[b]
        return round(((A[-1][1] / A[-1 - n][1]) / (B[-1][1] / B[-1 - n][1]) - 1) * 100, 1)
    breadth = round(sum(1 for s in S.values() if s['v200'] > 0) / len(S) * 100, 1)
    g = {
        'spx': {'last': round(v[-1], 2), 'date': spx[-1][0], 'high': round(hi, 2), 'high_date': hi_d, 'off': round((v[-1] / hi - 1) * 100, 1),
                'low_since_high': round(min(v[v.index(hi):]), 2), 'ytd': E.get('SPY', {}).get('ytd')},
        'value_vs_growth': {'m3': rel('IVE', 'IVW', 63), 'm6': rel('IVE', 'IVW', 126), 'ytd': round((E['IVE']['ytd'] or 0) - (E['IVW']['ytd'] or 0), 1)},
        'equal_vs_cap': {'m3': rel('RSP', 'SPY', 63), 'm6': rel('RSP', 'SPY', 126), 'ytd': round((E['RSP']['ytd'] or 0) - (E['SPY']['ytd'] or 0), 1)},
        'small_vs_large': {'m3': rel('IWM', 'SPY', 63)},
        'credit': {'m3': rel('HYG', 'IEF', 63)},
        'breadth200': breadth,
        'vix': round(ok['^VIX'][-1][1], 2) if '^VIX' in ok else None,
        'tnx': round(ok['^TNX'][-1][1], 3) if '^TNX' in ok else None,
    }
    # Track record: every dated call in calls.json, priced at its date and now.
    calls_path = os.path.join(ROOT, 'data', 'calls.json')
    track = []
    if os.path.exists(calls_path):
        need = {c['sym'] for c in json.load(open(calls_path))['calls']} - set(ok)
        with ThreadPoolExecutor(8) as ex:
            for s, h in zip(need, ex.map(lambda x: fetch(x, '2y'), need)):
                if h: ok[s] = h
        for c in json.load(open(calls_path))['calls']:
            h = ok.get(c['sym']); b = ok['^GSPC']
            if not h: continue
            at = [x for x in h if x[0] <= c['date']]; bt = [x for x in b if x[0] <= c['date']]
            if not at or not bt: continue
            r = (h[-1][1] / at[-1][1] - 1) * 100; m = (b[-1][1] / bt[-1][1] - 1) * 100
            track.append(dict(c, p0=round(at[-1][1], 2), p=round(h[-1][1], 2), ret=round(r, 1), spx=round(m, 1),
                              edge=round((r - m) * (1 if c.get('side', 'add') != 'cut' else -1), 1)))
    # Paper portfolios: value of $100 from their start date, against their benchmark.
    port = []
    if os.path.exists(calls_path):
        for P in json.load(open(calls_path)).get('portfolios', []):
            def grow(w):
                tot = 0
                for s, wt in w.items():
                    h = ok.get(s) or fetch(s, '2y')
                    if not h: return None
                    ok[s] = h; at = [x for x in h if x[0] <= P['date']]
                    if not at: return None
                    tot += wt / 100 * h[-1][1] / at[-1][1]
                return round((tot - 1) * 100, 2)
            pr = grow(P['weights']); br = grow(P['bench'])
            legs = {s: round((ok[s][-1][1] / [x for x in ok[s] if x[0] <= P['date']][-1][1] - 1) * 100, 1) for s in P['weights'] if s in ok}
            port.append(dict(id=P['id'], name=P['name'], date=P['date'], ret=pr, bench=br, legs=legs))
    out = {'asof': dt.datetime.now(NY).isoformat(timespec='minutes'), 'date': spx[-1][0], 'gauges': g,
           'etf': E, 'stocks': S, 'track': track, 'portfolios': port}
    json.dump(out, open(os.path.join(ROOT, 'data', 'live.json'), 'w'), separators=(',', ':'))
    print('wrote live.json', g['spx'], 'breadth', breadth, 'track', len(track))


if __name__ == '__main__':
    main()
