"""Builds the site: wraps each page in src/ with the shared head, header and footer.

Run `python3 build.py` after editing anything in src/. Each src page starts with two lines:
  <!-- title: Page title -->
  <!-- description: One sentence for search results -->
`{{butler}}` inserts the mascot (assets/mascot.webp, with a PNG for older browsers).
"""
import hashlib
import pathlib, re

ROOT = pathlib.Path(__file__).parent
# Version tag on the style sheets, so browsers load the new styles as soon as they change.
CSS_VERSION = hashlib.sha1((ROOT / 'assets/site.css').read_bytes()).hexdigest()[:8]
BIZ_CSS_VERSION = hashlib.sha1((ROOT / 'business/business.css').read_bytes()).hexdigest()[:8]
# And on the mark beside the name (Dec 2: it became the bow tie; without a tag browsers kept showing the old picture).
MARK_VERSION = hashlib.sha1((ROOT / 'assets/mark.png').read_bytes()).hexdigest()[:8]
# Version tags on the page scripts too (Nov 25: every script is a file, so pages can forbid inline scripts).
def js_version(name):
    return hashlib.sha1((ROOT / f'assets/{name}.js').read_bytes()).hexdigest()[:8]

# Every page's security policy (Nov 25): its own files only, plus Gracio's Supabase project for the pages that
# load a shared business or collection. No inline scripts or styles anywhere, so injected markup can't run.
# Images may also come from that project (Nov 26: review photos on a shared business, through signed links).
SUPABASE = 'https://afjoucvqxxtwfpbpweph.supabase.co'
CSP = (f"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: {SUPABASE}; "
       f"connect-src {SUPABASE}; base-uri 'none'; form-action 'none'")

ROOT = pathlib.Path(__file__).parent
SITE = 'https://gracioapp.com'
# The mascot artwork (Abel's final version; recolored Nov 22, 2026 to muted teal with a champagne bow tie, same as the app).
BUTLER = ('<picture><source srcset="/assets/mascot.webp" type="image/webp">'
          '<img src="/assets/mascot.png" width="566" height="834" alt="Gracio\'s mascot, a teal butler with a bow tie holding a card marked G"></picture>')
NAV = [('/#app', 'The app'), ('/#scale', 'The scale'), ('/#rules', 'Our rules'), ('/support.html', 'Support')]
# The home page's own styles (Jan 2 2027, Abel's pick C); the other pages never load them.
HOME_CSS_VERSION = hashlib.sha1((ROOT / 'assets/home.css').read_bytes()).hexdigest()[:8]


# Pages people share by link show a short burgundy banner in Messages: the bow tie, the name and the mascot peeking up (Abel, Dec 31
# 2026, pick 3: "should be burgundy"). Before it, a cream one; the page's big mascot filled the bubble, then a 140 px icon was too small (Apple's note TN3156:
# a picture under 150 pixels wide is ignored or shown as an icon). A changed picture needs a new file name: previews are kept.
SHARE_BANNER = {'/', '/r.html', '/c.html', '/p.html', '/u.html', '/404.html'}


def head(title, desc, path, robots=None):
    banner = path in SHARE_BANNER
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<title>{title}</title>
<meta name="description" content="{desc}">
{f'<meta name="robots" content="{robots}">' + chr(10) if robots else ''}<link rel="canonical" href="{SITE}{path}">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="{"/assets/share-icon.png" if banner else "/apple-touch-icon.png"}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}{path}">
{f'<meta property="og:image" content="{SITE}/assets/share-burgundy.png">' + chr(10) + '<meta property="og:image:width" content="1200">' + chr(10) + '<meta property="og:image:height" content="506">' + chr(10) if banner else ''}<meta name="theme-color" content="#FFFFFF">
<link rel="preload" href="/assets/fonts/cormorant-sc-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v={CSS_VERSION}">
{f'<link rel="stylesheet" href="/assets/home.css?v={HOME_CSS_VERSION}">' + chr(10) if path == '/' else ''}</head>
{'<body class="page-home">' if path == '/' else '<body>'}
'''


def top(path):
    """The site header: brand, page links and the For business button (on phones, all in a Menu). Also written into business/index.html by this script."""
    current = ' aria-current="page"'  # kept outside the f-string so older Pythons (before 3.12) can run this
    links = ''.join(f'<a href="{h}"{current if h == path else ""}>{label}</a>' for h, label in NAV)
    biz = ' aria-current="page"' if path == '/business/' else ''
    return f'''<header class="top"><div class="wrap">
  <a class="brand" href="/" aria-label="Gracio home"><img src="/assets/mark.png?v={MARK_VERSION}" alt=""><span>Gracio</span></a>
  <nav class="nav-wide" aria-label="Main">{links}<a class="nav-cta" href="/business/"{biz}>For business</a></nav>
  <details class="nav-menu">
    <summary aria-label="Menu"><span class="bars" aria-hidden="true"></span>Menu</summary>
    <nav aria-label="Main menu">{links}<a class="nav-cta" href="/business/"{biz}>For business</a></nav>
  </details>
</div></header>
<script src="/assets/menu.js?v={js_version('menu')}" defer></script>
'''


FOOT = '''<footer><div class="wrap">
  <div class="foot-brand">
    <a class="brand" href="/" aria-label="Gracio home"><img src="/assets/mark.png?v={MARK_VERSION}" alt=""><span>Gracio</span></a>
    <p>Service, scored. An independent app made in Bergen County, New Jersey.</p>
  </div>
  <nav aria-label="Gracio"><h2>Gracio</h2><a href="/">Home</a><a href="/#app">The app</a><a href="/#scale">The scale</a><a href="/support.html">Support</a></nav>
  <nav aria-label="Business"><h2>Business</h2><a href="/business/">Claim your business</a><a href="/business/">Reply to reviews</a></nav>
  <nav aria-label="Legal"><h2>Legal</h2><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms of use</a><a href="/open-source.html">Open-source software</a></nav>
  <nav aria-label="Follow"><h2>Follow</h2><a href="https://www.instagram.com/gracioapp">Instagram</a><a href="https://www.tiktok.com/@gracioapp">TikTok</a></nav>
  <div class="foot-small">
    <p>© 2026 Gracio. Business listings from the <a href="https://overturemaps.org">Overture Maps Foundation</a>. <a href="https://logo.dev">Logos provided by Logo.dev</a>.</p>
    <a class="top-link" href="#">Back to top ↑</a>
  </div>
</div></footer>
</body>
</html>
'''.replace('{MARK_VERSION}', MARK_VERSION)

# For someone who opened a friend's link without Gracio (Jan 2 2027, Abel's pick A4). Filled in by assets/share.js, which
# also points every [data-get] at TestFlight or the Android app.
BANNER = '''<aside class="get-banner" aria-label="Get the app"><div class="wrap">
  <img src="/apple-touch-icon.png" alt="" width="44" height="44">
  <p><strong>Gracio</strong><span>Free for iPhone and Android</span></p>
  <a class="button" href="/get.html" data-get>Get</a>
</div></aside>
'''
CARD = '''<section class="get-card" id="card" aria-label="Get Gracio" hidden>
  <div id="cardIn">
    <p id="cardLine">{line}</p>
    <a class="button" id="getCard" href="/get.html" data-get>Get Gracio</a>
    <p class="after" id="after" hidden>Once it’s installed, come back and tap this link again.</p>
    <a class="quiet" id="openLink" href="#">I have it. Open the app</a>
  </div>
</section>'''

for src in sorted((ROOT / 'src').glob('*.html')):
    text = src.read_text()
    title = re.search(r'<!-- title: (.*?) -->', text).group(1)
    desc = re.search(r'<!-- description: (.*?) -->', text).group(1)
    robots = re.search(r'<!-- robots: (.*?) -->', text)  # e.g. noindex for shared-collection pages
    body = re.sub(r'<!-- (title|description|robots): .*? -->\n?', '', text).replace('{{butler}}', BUTLER)
    body = re.sub(r'\{\{js:(\w+)\}\}', lambda m: js_version(m.group(1)), body)
    path = '/' if src.name == 'index.html' else f'/{src.name}'
    # A page opened from a shared link ({{card:what the app adds}}): the banner over everything, and the card at the foot.
    shared = '{{card:' in body
    body = re.sub(r'\{\{card:(.*?)\}\}', lambda m: CARD.replace('{line}', m.group(1)), body)
    (ROOT / src.name).write_text(head(title, desc, path, robots and robots.group(1)) + (BANNER if shared else '') + top(path) + body + FOOT)
    print('built', src.name)


# The business page is hand-written: point its style sheets at the current versions too.
_biz = ROOT / 'business/index.html'
_html = _biz.read_text()
_new = re.sub(r'href="/assets/site\.css(\?v=\w+)?"', f'href="/assets/site.css?v={CSS_VERSION}"', _html)
_new = re.sub(r'href="/business/business\.css(\?v=\w+)?"', f'href="/business/business.css?v={BIZ_CSS_VERSION}"', _new)
# And its script (Dec 2): the page and the script changed together, and an old copy of one with a new copy of the
# other would break the sign-in code step.
_BIZ_JS_VERSION = hashlib.sha1((ROOT / 'business/app.js').read_bytes()).hexdigest()[:8]
_new = re.sub(r'src="/business/app\.js(\?v=\w+)?"', f'src="/business/app.js?v={_BIZ_JS_VERSION}"', _new)
_BIZ_ICONS_VERSION = hashlib.sha1((ROOT / 'business/icons.js').read_bytes()).hexdigest()[:8]
_new = re.sub(r'src="/business/icons\.js(\?v=\w+)?"', f'src="/business/icons.js?v={_BIZ_ICONS_VERSION}"', _new)
_new = re.sub(r'src="/assets/mark\.png(\?v=\w*)?"', f'src="/assets/mark.png?v={MARK_VERSION}"', _new)
# Its header is the shared one (Nov 23: the phone Menu), with For business marked as the current page.
_new = re.sub(r'<header class="top">.*?</header>\n(?:<script>document\.querySelectorAll\(\'\.nav-menu[^\n]*</script>\n|<script src="/assets/menu\.js[^\n]*</script>\n)*', lambda _m: top('/business/'), _new, count=1, flags=re.S)
if _new != _html:
    _biz.write_text(_new)
