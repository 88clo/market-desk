"""Put the "Act now" section at the top of each dashboard page, right after the Market Desk nav bar.
Safe to run again: it replaces its own earlier insertion. Run after tools/build.py."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = {
    'spx': 'The original deep dive (prices through Nov 4): history since 2023, the Nov 4 add-and-cut list, outlook and lessons',
    'downturn': 'Six US declines since 2000, warning signals, what held up, and a plan for each stage',
    'etf': 'Outlooks for every kind of fund, upcoming catalysts, the full model portfolio and your holdings',
    'lessons': '',
}
START, END = '<!-- actnow:start -->', '<!-- actnow:end -->'
for view, full in PAGES.items():
    p = os.path.join(ROOT, view, 'index.html'); s = open(p).read()
    s = re.sub(re.escape(START) + '.*?' + re.escape(END), '', s, flags=re.S)
    block = (START + '<link rel="stylesheet" href="../assets/actnow.css"><section id="actnow" data-view="%s" data-full="%s" aria-label="Act now"></section>'
             '<script src="../assets/market.js" defer></script><script src="../assets/actnow.js" defer></script>' + END) % (view, full)
    i = s.index('class="mdnav"'); j = s.index('</script>', i) + len('</script>')  # after the nav bar and its script
    s = s[:j] + block + s[j:]
    open(p, 'w').write(s); print('ok', view)
