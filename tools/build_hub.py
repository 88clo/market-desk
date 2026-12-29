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
