"""Packs the whole game into one HTML file that plays with no internet: styles, fonts, the 3D library and every script.

Usage: python3 tools/one-file.py            writes dist/Bonnie-and-Clyde-1934.html
       python3 tools/one-file.py --timed    writes dist/Time-the-game.html, a copy that plays by itself and says how fast it runs (see tests/lib/real.js)
"""
import base64, pathlib, re, sys
TIMED = '--timed' in sys.argv; G = pathlib.Path(__file__).resolve().parent.parent; OUT = G / 'dist' / ('Time-the-game.html' if TIMED else 'Bonnie-and-Clyde-1934.html'); OUT.parent.mkdir(exist_ok=True)
FONTS = [('Jost', 'normal', '400 800', 'Jost-400_500_600_700_800'), ('Jost', 'italic', '400', 'Jost-italic-400'), ('League Gothic', 'normal', '400', 'LeagueGothic-400'), ('Limelight', 'normal', '400', 'Limelight-400'),
         ('Old Standard TT', 'normal', '400', 'OldStandardTT-400'), ('Old Standard TT', 'normal', '700', 'OldStandardTT-700'), ('Old Standard TT', 'italic', '400', 'OldStandardTT-italic-400')]
FILES = re.search(r"const FILES = \[(.*?)\]", (G / 'js/start.js').read_text(encoding='utf-8')).group(1).replace("'", '').split(', ')
def one(s, pat, new, flags=0):
    s, n = re.subn(pat, lambda m: new, s, flags=flags); assert n == 1, (n, pat); return s
h = (G / 'index.html').read_text(encoding='utf-8')
h = one(h, r'<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- Bonnie and Clyde 1934. The whole game is in this one file: open it in Chrome, no internet needed.\n     Includes three.js r149 (MIT License) and the fonts Jost, League Gothic, Limelight and Old Standard TT (SIL Open Font License 1.1, https://openfontlicense.org). -->\n')
h = one(h, r'<meta name="claude:search"[^>]*>\n', ''); h = one(h, r'<link rel="preconnect" href="https://fonts.googleapis.com">\n', ''); h = one(h, r'<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n', ''); h = one(h, r'<link rel="stylesheet" href="https://fonts.googleapis.com/[^>]*>\n', '')
face = ''.join("@font-face { font-family: '%s'; font-style: %s; font-weight: %s; src: url(data:font/woff2;base64,%s) format('woff2'); }\n" % (n, s, w, base64.b64encode((G / 'tools/fonts' / (f + '.woff2')).read_bytes()).decode()) for n, s, w, f in FONTS)
css = (G / 'css/game.css').read_text(encoding='utf-8'); assert '</style' not in css and 'url(' not in css
h = one(h, r'<link rel="stylesheet" href="css/game.css">\n', '<style>\n' + face + css + '</style>\n')
text = lambda d, *names: [(G / d / f'{n}.js').read_text(encoding='utf-8') for n in names]; js = text('js', 'three.min', *FILES)
if TIMED: js = text('tests/lib', 'early') + js + text('tests/lib', 'bot', 'bankbot', 'real'); h = one(h, r'<title>[^<]*</title>', '<title>Time the game</title>')
assert not any('</script' in j or '<!--' in j for j in js)
h = one(h, r'<script src="js/start.js"></script>\n', ''.join(f'<script>\n{j.rstrip()}\n</script>\n' for j in js))
OUT.write_text(h, encoding='utf-8'); print(OUT, OUT.stat().st_size, 'bytes,', len(js), 'scripts,', len(FONTS), 'fonts'); print('still loaded from elsewhere:', re.findall(r'(?:src|href)="(?!https?://|#)[^"]*"', h[:h.index('<script>')])[:5], re.findall(r'<(?:link|script|img)[^>]*(?:src|href)=[^>]*>', h)[:5])
