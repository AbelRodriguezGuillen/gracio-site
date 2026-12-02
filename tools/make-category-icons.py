"""Writes business/icons.js: the app's category symbols (and the shop front) as SVG path data, taken from the
same icon font the app uses (Ionicons, in the Gracio app repo's node_modules). Used by the business page to show
the "category" and "shop front" business pictures exactly as the app draws them.

Run: python3 tools/make-category-icons.py <path to the Gracio app repo>     (needs: pip install fonttools)
"""
import json, pathlib, re, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

app = pathlib.Path(sys.argv[1])
vendor = app / 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons'
font = TTFont(vendor / 'Fonts/Ionicons.ttf')
codes = json.loads((vendor / 'glyphmaps/Ionicons.json').read_text())
# Category key -> icon name, read from the app so the two cannot drift apart.
cats = dict(re.findall(r"key: '(\w+)'.*?icon: '([a-z-]+)'", (app / 'src/lib/categories.ts').read_text()))
cats['shopfront'] = 'storefront-outline'
glyphs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
asc = font['hhea'].ascent
out = {}
for key, name in sorted(cats.items()):
    g = glyphs[cmap[codes[name]]]
    pen = SVGPathPen(glyphs, lambda v: ('%.1f' % v).rstrip('0').rstrip('.'))
    # The font's y axis points up; SVG's points down.
    g.draw(TransformPen(pen, (1, 0, 0, -1, 0, asc)))
    out[key] = {'d': pen.getCommands(), 'w': g.width}
js = ("// Made by tools/make-category-icons.py from the app's icon font. Do not edit by hand.\n"
      "window.GRACIO_ICONS = " + json.dumps({'box': upm, 'icons': out}, separators=(',', ':')) + ";\n")
(pathlib.Path(__file__).parent.parent / 'business/icons.js').write_text(js)
print(len(out), 'icons,', len(js), 'bytes, units', upm, 'ascent', asc)
