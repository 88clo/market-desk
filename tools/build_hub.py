"""Refresh the data built into index.html, and write the claude.ai copy of the hub.

The claude.ai copy can't fetch live data (its pages may only load from their own address), so it
shows whatever is built in. Run this after the data files change, then upload hub/market-desk.html
to the claude.ai artifact. Usage: python3 tools/build_hub.py [out_path]
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'hub', 'market-desk.html')
LINKS = {  # site paths -> claude.ai artifacts
    'spx/#month': 'https://claude.ai/artifact/JNH69umZsfKm4sHRSQur3L#month',
    'spx/': 'https://claude.ai/artifact/JNH69umZsfKm4sHRSQur3L',
    'downturn/': 'https://claude.ai/artifact/Ep32oqGTBW1zKGeiFrzJx1',
    'etf/': 'https://claude.ai/artifact/S752kVNvG6bgcR89S9vr9M',
    'regimes/': 'https://claude.ai/artifact/RES9qxbEVNfhyAbiMiPZcv',
    'lessons/': 'https://claude.ai/artifact/2AQHwWYF7v9ouQffqLAiG4',
}


def load(name):
    return json.dumps(json.load(open(os.path.join(ROOT, 'data', name))), ensure_ascii=False, separators=(',', ':'))


s = open(os.path.join(ROOT, 'index.html')).read()
# The three built-in data blocks, in page order: prices, notes, weekly log.
data = [load('prices.json'), load('brief.json'), load('weekly.json')]
parts = re.split(r'(const FALLBACK = )(\{.*?\});\n', s)
assert len(parts) == 1 + 3 * 3, 'expected three FALLBACK blocks'
out, k = [parts[0]], 0
for i in range(1, len(parts), 3):
    out += [parts[i], data[k].replace('</', '<\\/') + ';\n', parts[i + 2]]; k += 1
s = ''.join(out)

# The three dashboard pictures on the home page, from the latest data (never hand-edited).
import datetime as _dt
_md = lambda d: _dt.date.fromisoformat(d).strftime('%b %-d, %Y')
_P = json.load(open(os.path.join(ROOT, 'data', 'prices.json')))['series']['VOO']
_L = json.load(open(os.path.join(ROOT, 'data', 'live.json')))
_C = json.load(open(os.path.join(ROOT, 'data', 'calls.json')))
_V = json.load(open(os.path.join(ROOT, 'data', 'views.json')))
_g = _L['gauges']['spx']
_ser = [x for x in _P if x[0] >= (_dt.date.fromisoformat(_P[-1][0]) - _dt.timedelta(days=150)).isoformat()]
_k = _g['high'] / max(v for _, v in _P)
_vals = [round(v * _k, 1) for _, v in _ser]
if _g['date'] > _ser[-1][0]: _vals.append(round(_g['last'], 1))
_pf = _C['portfolios'][-1]
_hold = sorted(_pf['weights'].items(), key=lambda kv: -kv[1])
_sl = lambda t: (_V['holdings'].get(t) or {}).get('sleeve', 'Other')
_order = ['AI build-out', 'Growth beyond AI', 'Real assets', 'Diversifiers', 'Protection', 'Stocks', 'Other']
_hold.sort(key=lambda kv: (_order.index(_sl(kv[0])) if _sl(kv[0]) in _order else 9, -kv[1]))
_grp = {}
for t, w in _hold: _grp[_sl(t)] = _grp.get(_sl(t), 0) + w
CARDS = {
    'spx': {'v': _vals, 'record': _g['high'], 'off': _g['off'], 'from': _dt.date.fromisoformat(_ser[0][0]).strftime('%b'), 'to': _md(_g['date'])},
    'down': {'off': _g['off'], 'low': round((_g['low_since_high'] / _g['high'] - 1) * 100, 1), 'to': _md(_g['date'])},
    'etf': {'date': _md(_pf['date']), 'h': [[t, w, _sl(t)] for t, w in _hold], 'g': [[g, w] for g, w in sorted(_grp.items(), key=lambda kv: _order.index(kv[0]) if kv[0] in _order else 9)]},
}
s, n = re.subn(r'const CARDS = \{.*?\};\n', lambda m: 'const CARDS = ' + json.dumps(CARDS, separators=(',', ':')) + ';\n', s, count=1)
assert n == 1, 'CARDS block missing from index.html'
open(os.path.join(ROOT, 'index.html'), 'w').write(s)

# claude.ai copy: the page's own styles and body, without the site wrapper, with artifact links.
head_end = s.index('</style></head><body>')
styles = s[s.index('{display:none!important}') + len('{display:none!important}'):head_end]
body = s[s.index('<title>Market Desk'):]
for a, b in LINKS.items():
    body = body.replace('href="%s"' % a, 'href="%s"' % b)
hub = body.replace('</title>', '</title>\n<style>' + styles + '</style>', 1)
assert 'session_01Y9' not in hub
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w').write(hub)
print('index.html data refreshed; wrote', OUT, len(hub))
