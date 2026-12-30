"""Write single-file copies of the three dashboards for claude.ai, with today's data built in.

claude.ai pages can't fetch from GitHub, so each copy inlines the Act-now scripts, styles and data files.
Usage: python3 tools/build_artifacts.py [out_dir]   -> out_dir/{spx,downturn,etf}.html
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/pub'
LESSONS = '2AQHwWYF7v9ouQffqLAiG4'  # claude.ai link id of the Lessons copy
ART = {'': '2yY1iHHgi5zwjYHRerFkuV', 'spx/': 'JNH69umZsfKm4sHRSQur3L', 'downturn/': 'Ep32oqGTBW1zKGeiFrzJx1',
       'etf/': 'S752kVNvG6bgcR89S9vr9M', 'regimes/': 'RES9qxbEVNfhyAbiMiPZcv', 'lessons/': LESSONS}
SLUG = {'spx': '8ca3e439-4c17-4710-8066-5a2718dcdb9b', 'downturn': '6fd802f2-e051-4fb3-8c6e-8a6976d20952',
        'etf': 'cb4d69ad-3ec2-4ac8-a8e1-2249d63e52b0', 'lessons': '09692fd4-743a-4649-993f-ea765482d345'}
FILES = {'spx': ['live.json', 'views.json', 'calls.json', 'spx_names.json', 'drivers.json', 'ledger.json'],
         'downturn': ['live.json', 'views.json', 'calls.json', 'spx_names.json', 'history.json', 'ledger.json'],
         'etf': ['live.json', 'views.json', 'calls.json', 'spx_names.json', 'ledger.json'],
         'lessons': ['live.json', 'views.json', 'calls.json', 'history.json', 'ledger.json']}
rd = lambda *p: open(os.path.join(ROOT, *p)).read()
os.makedirs(OUT, exist_ok=True)
css, mjs, ajs = rd('assets', 'actnow.css'), rd('assets', 'market.js'), rd('assets', 'actnow.js')
for view in SLUG:
    s = rd(view, 'index.html')
    for path, a in ART.items():
        if not a: continue
        s = s.replace('href="../%s"' % path, 'href="https://claude.ai/artifact/%s"' % a)
    data = {f: json.load(open(os.path.join(ROOT, 'data', f))) for f in FILES[view]}
    blob = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    s = s.replace('<link rel="stylesheet" href="../assets/actnow.css">', '<style>' + css + '</style>')
    s = s.replace('<script src="../assets/market.js" defer></script><script src="../assets/actnow.js" defer></script>',
                  '<script>window.MD_DATA=' + blob + ';window.MD_LESSONS_URL=' + json.dumps('https://claude.ai/artifact/' + LESSONS if LESSONS else '') + ';</script><script>' + mjs + '</script><script>' + ajs + '</script>')
    assert '../assets/' not in s and 'session_01Y9' not in s, view
    chat = os.environ.get('MD_ETF_CHAT', '')  # the owner's private chat link: never stored in this public repo
    if view == 'etf' and chat.startswith('https://claude.ai/'):
        s = s.replace('"chat":""', '"chat":"%s"' % chat, 1)
    pf = os.environ.get('MD_PORTFOLIO', '')  # the owner's private holdings dashboard: only in the claude.ai copy
    if view == 'etf' and pf.startswith('https://claude.ai/artifact/'):
        s = s.replace('window.MD_DATA=', 'window.MD_PORTFOLIO_URL=' + json.dumps(pf) + ';window.MD_DATA=', 1)
        s = s.replace('Open chat \u2197</a>', 'Open chat \u2197</a><a class="chat" href="%s" target="_blank" rel="noopener" title="Your actual ETF holdings (only you can open it)">My holdings \u2197</a>' % pf, 1)
    open(os.path.join(OUT, view + '.html'), 'w').write(s)
    print(view, SLUG[view], len(s))
