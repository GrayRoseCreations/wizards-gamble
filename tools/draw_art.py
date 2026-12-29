"""Draws every picture in public/. Needs Pillow. Run: python3 tools/draw_art.py

Everything has two frames. Wizards face the other side: blue looks right, red looks left.
"""
import math
import shutil
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).parent.parent / 'public'
LINE = (26, 21, 48, 255)
SKIN, SHADE, HAIR, WOOD, GOLD, BOOT = '#f0c08c', '#cf9566', '#dfe3ee', '#7a4a20', '#e8c77a', '#5a3a22'
C = {'blue': dict(m='#2f6fe0', d='#1f479c', o='#4ac3e8', o2='#9ff0ff', e='#5b9bff', l='#c4dcff'),
     'red': dict(m='#c5303f', d='#8a1f33', o='#ff9a3c', o2='#ffd27a', e='#ff5563', l='#ffc9cd')}
FIRE = ('#ff6a1f', '#ffb02e', '#ffe98a')

def new(w=40, h=32):
    im = Image.new('RGBA', (w, h))
    return im, rect(im)
def rect(im):
    d = ImageDraw.Draw(im)
    return lambda x, y, w, h, c: d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)
def outline(im):
    s, p, (W, H) = im.copy().load(), im.load(), im.size
    for y in range(H):
        for x in range(W):
            if s[x, y][3] == 0 and any(0 <= x + a < W and 0 <= y + b < H and s[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                p[x, y] = LINE
def finish(im, color, left=3):
    im = im.crop((left, 0, left + 32, 32))
    return im if color == 'blue' else im.transpose(Image.FLIP_LEFT_RIGHT)

# Wizard parts

def robe(r, c, y=0, x=0):
    r(10+x, 15+y, 12, 14-y, c['m']); r(18+x, 15+y, 4, 14-y, c['d']); r(9+x, 25, 14, 4, c['m']); r(19+x, 25, 4, 4, c['d']); r(10+x, 20+y, 12, 2, GOLD)
def face(r, y=0, x=0, skin=SKIN, shade=SHADE, hair=HAIR, eyes='open'):
    r(12+x, 6+y, 8, 8, skin); r(18+x, 6+y, 2, 8, shade); r(11+x, 4+y, 9, 3, hair); r(11+x, 6+y, 1, 4, hair)
    if eyes == 'open':
        r(15+x, 9+y, 1, 2, LINE); r(18+x, 9+y, 1, 2, LINE)
    if eyes == 'happy':
        for e in (14, 17): r(e+x, 10+y, 1, 1, LINE); r(e+1+x, 9+y, 1, 1, LINE); r(e+2+x, 10+y, 1, 1, LINE)
    if eyes == 'wide':
        for e in (14, 17): r(e+x, 8+y, 2, 3, '#ffffff'); r(e+1+x, 9+y, 1, 1, LINE)
    if eyes == 'fierce':
        r(14+x, 8+y, 2, 1, LINE); r(15+x, 9+y, 1, 2, LINE); r(18+x, 8+y, 2, 1, LINE); r(18+x, 9+y, 1, 2, LINE)
    if eyes == 'shut':
        for e in (14, 17): r(e+x, 8+y, 1, 1, LINE); r(e+1+x, 9+y, 1, 1, LINE); r(e+x, 10+y, 1, 1, LINE)
    if eyes == 'aside':
        for e in (14, 17): r(e+x, 8+y, 2, 3, '#ffffff'); r(e+x, 9+y, 1, 2, LINE)
    r(12+x, 12+y, 8, 4, hair); r(13+x, 16+y, 6, 3, hair); r(14+x, 19+y, 3, 1, hair)
def hat(r, c, y=0, x=0):
    r(9+x, 5+y, 14, 2, c['d']); r(11+x, 2+y, 9, 3, c['m']); r(13+x, y, 5, 2, c['m']); r(14+x, 3+y, 2, 1, GOLD)
def sparkle(r, x, y, c):
    r(x, y, 1, 3, c); r(x-1, y+1, 3, 1, c)

# Wizard poses. Each takes a color and a frame, 1 or 2.

def idle(k, p):
    c = C[k]; im, r = new(); u = p - 1
    robe(r, c, -u); face(r, -u); hat(r, c, -u); r(13, 0, 5, 2, c['m']); r(8, 17-u, 3, 5, c['m'])
    r(22, 15-u, 3, 3, SKIN); r(24, 9-u, 2, 20+u, WOOD); r(23, 4-u, 4, 5, c['o2'] if u else c['o']); r(24, 5-u, 1, 1, '#ffffff')
    if u:
        for x, y in ((21, 1), (29, 2), (29, 9)): r(x, y, 1, 1, c['o2'])
    outline(im); return finish(im, k, 6)
def cast(k, p):
    """The staff is its own picture, so it can shake on its own."""
    c = C[k]; im, r = new(); u = p - 1
    robe(r, c, -u); face(r, -u); hat(r, c, -u); r(13, 0, 5, 2, c['m']); r(8, 17-u, 3, 5, c['m'])
    if u: r(7, 26, 2, 3, c['m'])
    r(18, 16, 6, 4, c['d']); r(23, 16, 3, 4, SKIN)
    outline(im); return finish(im, k, 6)
def brace(k, p):
    """Set: feet planted, both hands on the staff."""
    c = C[k]; im, r = new(); u = p - 1
    r(7, 27, 5, 2, BOOT); r(20, 27, 5, 2, BOOT)
    robe(r, c, 1); r(8, 24, 16, 3, c['m']); r(20, 24, 4, 3, c['d']); face(r, 1, eyes='fierce'); hat(r, c, 1)
    r(8, 17, 12, 3, c['m']); r(19, 16, 3, 4, SKIN); r(18, 19, 5, 2, c['d']); r(24, 16, 3, 4, SKIN)
    outline(im); r = rect(im)
    for x, y in (((7, 22), (26, 25)) if u else ((6, 24), (27, 23))): r(x, y, 1, 3, c['l'])
    return finish(im, k, 6)
def staff(k, p, glow=False):
    c = C[k]; im, r = new(); u = p - 1
    r(20, 17, 14, 2, WOOD); r(33, 15, 4, 6, c['e']); r(34, 16, 2, 4, c['l'] if u else '#ffffff')
    outline(im); r = rect(im)
    if glow:
        a = 1 + u
        r(33-a, 14-a, 5+a, 1, c['l']); r(33-a, 21+a, 5+a, 1, c['l']); r(32-a, 15-a, 1, 6+2*a, c['l'])
    elif u:
        for x, y in ((31, 13), (36, 13), (31, 22), (36, 22)): r(x, y, 1, 1, c['l'])
    return finish(im, k, 6)
def win(k, p):
    c = C[k]; im, r = new(); x = 2
    r(12, 15, 12, 11, c['m']); r(20, 15, 4, 11, c['d']); r(11, 23, 14, 4, c['m']); r(21, 23, 4, 4, c['d']); r(12, 20, 12, 2, GOLD)
    r(13, 27, 4, 2, BOOT); r(24, 25, 5, 2, BOOT)
    face(r, 2, x, eyes='happy'); hat(r, c, 2, x)
    r(9, 13, 3, 3, c['m']); r(7, 11, 3, 3, SKIN)
    r(24, 13, 3, 3, c['d']); r(26, 10, 3, 3, SKIN); r(27, 6, 2, 14, WOOD); r(26, 2, 4, 5, c['o2'] if p == 2 else c['o']); r(27, 3, 1, 1, '#ffffff')
    if p == 2: im = im.transpose(Image.FLIP_LEFT_RIGHT).transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1, 2))
    outline(im); r = rect(im)
    for a, b in (((5, 4), (33, 12), (6, 20)) if p == 1 else ((32, 3), (5, 9), (33, 20))): sparkle(r, a, b, c['l'])
    return finish(im, k)
def bust(k, p):
    c = C[k]; im, r = new(); soot = '#5d5366'; y = p - 1
    robe(r, c, y); r(8, 17+y, 3, 5, c['m']); face(r, y, 0, '#8a6f66', '#6b5550', '#6f6878', 'wide')
    for a, h in ((11, 3), (13, 4), (16, 3), (18, 4)): r(a, 4+y-h, 1, h, '#6f6878')
    for a in (11, 15, 20): r(a, 27, 1, 2, soot)
    r(12, 17+y, 2, 1, soot); r(17, 23, 2, 1, soot); r(22, 15+y, 3, 3, SKIN); r(24, 11+y, 2, 18-y, WOOD)
    if p == 2: r(23, 10, 1, 2, '#4a4152'); r(26, 11, 1, 1, '#4a4152')
    q, t = new(); hat(t, c, 0, -5-p); im.alpha_composite(q.rotate(8+10*p, center=(10-p, 4)))
    outline(im); r = rect(im)
    if p == 1: burst(r, 25, 8, c['l'], c['e'])
    else:
        for a, b, w, g in ((22, 2, 5, '#8d8599'), (27, 5, 4, '#6f6878'), (25, 0, 4, '#a9a2b3')): r(a, b, w, w-1, g); r(a+1, b-1, w-2, 1, g); r(a+1, b+w-1, w-2, 1, g)
    return finish(im, k)
def burst(r, cx, cy, light, edge, size=8):
    for y in range(-size+1, size):
        for x in range(-size+1, size):
            a = abs(x) + abs(y)
            if (x == 0 or y == 0 or abs(x) == abs(y)) and a <= size or a <= size//2: r(cx+x, cy+y, 1, 1, '#ffffff' if a <= 2 else light if a <= size//2 else edge)
def hit(k, p):
    """Losing Health: thrown back, then doubled over."""
    c = C[k]; im, r = new(); y = 1 if p == 1 else 3
    r(24, 12+y, 3, 3, SKIN); r(21, 14+y, 4, 3, c['d'])
    robe(r, c, y); face(r, y, eyes='shut'); hat(r, c, y-2 if p == 1 else y); r(15, 13+y, 3, 2, LINE)
    r(6, 12+y, 4, 3, c['m']); r(4, 10+y, 3, 3, SKIN); r(3, 3+y, 2, 17, WOOD); r(2, 1+y, 4, 4, c['o'])
    lean = 0.34 if p == 1 else 0.14
    im = im.transform(im.size, Image.AFFINE, (1, -lean, 28*lean-3, 0, 1, 0))
    outline(im); r = rect(im)
    if p == 1: burst(r, 27, 17, '#ffe98a', '#ffb02e', 6)
    else:
        for a, b in ((28, 8), (31, 14), (28, 21)): r(a, b, 2, 1, '#ffe98a')
    return finish(im, k, 2)
def shrug(k, p):
    c = C[k]; im, r = new(); u = p - 1
    ImageDraw.Draw(im).line((8, 28, 27, 3), fill=WOOD, width=2); r(26, 0, 4, 5, c['o'])
    robe(r, c); face(r, u and 1, eyes='aside'); hat(r, c, u and 1)
    for x, hand in ((6, 3), (22, 26)): r(x, 16-u*2, 4, 4, c['m'] if x < 9 else c['d']); r(hand, 14-u*2, 4, 2, SKIN)
    outline(im); return finish(im, k)
def down(k, p):
    c = C[k]; im, r = new(); u = p - 1
    r(9, 21+u, 14, 8-u, c['m']); r(18, 21+u, 5, 8-u, c['d']); r(6, 26, 20, 3, c['m']); r(20, 26, 6, 3, c['d']); r(9, 24+u, 14, 1, GOLD)
    face(r, 9+u, eyes='none'); r(9, 24+u, 1, 1, c['m']); hat(r, c, 9+u); r(9, 15+u, 15, 2, c['d'])
    r(21, 20+u, 4, 3, c['d']); r(24, 20+u, 3, 3, SKIN); r(25, 3, 2, 26, WOOD)
    if p == 1: r(27, 3, 3, 6, '#f4f1ea'); r(30, 4, 3, 6, '#f4f1ea'); r(30, 4, 1, 6, '#c9c3d2')
    else: r(27, 4, 3, 6, '#f4f1ea'); r(30, 3, 4, 5, '#f4f1ea'); r(30, 3, 1, 5, '#c9c3d2')
    outline(im); r = rect(im); r(8-p, 10+4*p, 2, 2, '#8fd0ff')
    return finish(im, k)

# Effects

def beam(k, die, f):
    """A small die gives a thin, steady beam. A big one is wide and wild."""
    c = C[k]; im, r = new(16, 16)
    if die == 2: r(0, 7, 16, 2, '#ffffff'); r(8*f, 7, 6, 2, c['l'])
    if die == 4: r(0, 6, 16, 4, c['e']); r(0, 7, 16, 2, '#ffffff'); r(8*f, 7, 5, 2, c['l'])
    if die == 6:
        r(0, 5, 16, 6, c['e']); r(0, 6, 16, 4, c['l']); r(0, 7, 16, 2, '#ffffff')
        for x in (2, 10): r((x+4*f) % 16, 4, 3, 1, c['e']); r((x+4+4*f) % 16, 11, 3, 1, c['e'])
    if die == 8:
        top = [3, 1, 4, 2, 0, 3, 1, 4]; low = [2, 4, 1, 3, 4, 0, 3, 1]
        for i in range(8):
            a, b = top[(i+3*f) % 8], low[(i+3*f) % 8]
            r(i*2, a, 2, 16-a-b, c['e']); r(i*2, a+2, 2, 12-a-b, c['l']); r(i*2, 6+(i+f) % 2, 2, 3, '#ffffff')
    return im if k == 'blue' else im.transpose(Image.FLIP_LEFT_RIGHT)
def flames(f):
    """Wraps a beam, so the middle is left clear."""
    im, r = new(16, 24); high = [2, 5, 8, 4, 1, 4, 7, 3]
    for i in range(8):
        h = high[(i+4*f) % 8]; g = high[(i+2+4*f) % 8]
        for n, color in enumerate(FIRE):
            a, b = h-n*2-1, g-n*2-1
            if a > 0: r(i*2, 9-a, 2, a, color)
            if b > 0: r(i*2, 15, 2, b, color)
    return im
def blaze(f):
    """Flames for the clash and for a burning hit."""
    im, _ = new(32, 32); p = im.load()
    for y in range(32):
        for x in range(32):
            dx, dy = x-15.5, y-17; d = math.hypot(dx, dy); a = math.atan2(dy, dx)
            edge = 9 + 3*math.sin(a*7+f*2.6) + (4 if dy < 0 else 0)*abs(math.sin(a*3+f*1.6))
            if d < edge: p[x, y] = ImageColor(FIRE[2] if d < edge*0.45 else FIRE[1] if d < edge*0.72 else FIRE[0])
    return im
def ImageColor(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,)
def star(f):
    """The clash, drawn white. The game tints the outer part."""
    im, _ = new(19, 19); p = im.load()
    for y in range(19):
        for x in range(19):
            dx, dy = x-9, y-9; a = ((math.atan2(dy, dx) + f*math.pi/8) % (math.pi/4)) / (math.pi/4)
            if math.hypot(dx, dy) <= 4.6 + (9.6-f-4.6)*(abs(a-.5)*2)**2: p[x, y] = (255, 255, 255, 255)
    # Large, because browsers blur a small picture used as a mask.
    return im.resize((152, 152), 0)
def bubble(f):
    im, _ = new(34, 36); p = im.load()
    for y in range(36):
        for x in range(34):
            d = math.hypot((x-16.5)/16.5, (y-17.5)/17.5); a = math.atan2(y-17.5, x-16.5)
            if 0.9 < d <= 1.0: p[x, y] = (150, 240, 255, 255) if (a*4/math.pi+f) % 2 < 1.5 else (255, 255, 255, 255)
            elif d <= 0.9: p[x, y] = (150, 240, 255, 105 if 0.74 < d < 0.82 and -2.7 < a+f*0.25 < -1.7 else 38)
    return im

# Dice

GLYPH = {'1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '+': '000010111010000', '-': '000000111000000', 'd': '001001111101111'}
def write(r, text, x, y, c, s=1):
    for i, ch in enumerate(text):
        for n, on in enumerate(GLYPH[ch]):
            if on == '1': r(x+(i*4+n % 3)*s, y+n//3*s, s, s, c)
PIPS = {1: [(1, 1)], 2: [(0, 0), (2, 2)], 3: [(0, 0), (1, 1), (2, 2)], 4: [(0, 0), (2, 0), (0, 2), (2, 2)], 5: [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2)], 6: [(0, 0), (2, 0), (0, 1), (2, 1), (0, 2), (2, 2)]}
def die(k, sides, n):
    """n is a number that was rolled, or 'roll1' and 'roll2' while it tumbles."""
    c = C[k]; im, r = new(22, 22); d = ImageDraw.Draw(im); W = '#ffffff'
    shape = lambda points, color: d.polygon(points, fill=c[color])
    if sides == 2:
        if n == 'roll1': r(8, 2, 6, 18, c['m']); r(12, 2, 2, 18, c['d']); r(9, 5, 1, 12, c['l'])
        else:
            d.ellipse((1, 1, 20, 20), fill=c['d']); d.ellipse((1, 1, 19, 19), fill=c['l']); d.ellipse((3, 3, 17, 17), fill=c['m'])
            if n == 2: # heads: the wizard
                r(9, 3, 3, 2, c['d']); r(8, 5, 5, 2, c['d']); r(5, 7, 11, 2, c['d']); r(7, 9, 7, 3, SKIN); r(8, 10, 1, 1, LINE); r(11, 10, 1, 1, LINE); r(7, 12, 7, 2, HAIR); r(8, 14, 5, 2, HAIR); r(9, 16, 3, 1, HAIR)
            elif n == 1: # tails: a star
                r(10, 5, 1, 11, GOLD); r(5, 10, 11, 1, GOLD); r(8, 8, 5, 5, GOLD); r(9, 9, 3, 3, W)
            else: r(6, 6, 2, 6, W); r(8, 5, 3, 1, W)
    if sides == 4:
        if n == 'roll1': shape([(11, 20), (1, 3), (20, 3)], 'm'); shape([(11, 20), (20, 3), (15, 3)], 'd'); write(r, '4', 9, 5, W)
        elif n == 'roll2': shape([(2, 12), (18, 2), (19, 19)], 'm'); shape([(18, 2), (19, 19), (14, 14)], 'd'); write(r, '2', 11, 9, W)
        else: shape([(11, 1), (20, 19), (1, 19)], 'm'); shape([(11, 1), (20, 19), (16, 19)], 'd'); write(r, str(n), 9, 11, W)
    if sides == 6:
        if n == 'roll1':
            shape([(11, 1), (20, 10), (11, 19), (2, 10)], 'm'); shape([(11, 19), (20, 10), (20, 12), (11, 21)], 'd'); shape([(11, 19), (2, 10), (2, 12), (11, 21)], 'd')
            for x, y in ((10, 4), (5, 9), (10, 9), (15, 9), (10, 14)): r(x, y, 2, 2, W)
        elif n == 'roll2':
            shape([(2, 7), (7, 2), (20, 2), (15, 7)], 'e'); r(2, 7, 13, 13, c['m']); shape([(15, 7), (20, 2), (20, 15), (15, 19)], 'd')
            for x, y in ((4, 9), (11, 9), (4, 16), (11, 16), (10, 4), (17, 9)): r(x, y, 2, 2, W)
        else:
            r(2, 2, 18, 18, c['m']); r(2, 17, 18, 3, c['d'])
            for a, b in PIPS[n]: r(5+a*5, 3+b*5, 3, 3, W)
            for x, y in ((2, 2), (19, 2), (2, 19), (19, 19)): im.putpixel((x, y), (0, 0, 0, 0))
    if sides == 8:
        if n == 'roll1': shape([(1, 11), (7, 3), (20, 8), (15, 19)], 'm'); shape([(20, 8), (15, 19), (13, 12)], 'd'); shape([(1, 11), (7, 3), (13, 12)], 'e'); write(r, '8', 9, 12, W)
        elif n == 'roll2': shape([(6, 1), (19, 7), (16, 18), (2, 14)], 'm'); shape([(6, 1), (19, 7), (10, 9)], 'e'); shape([(16, 18), (2, 14), (10, 9)], 'd'); write(r, '3', 12, 9, W)
        else: shape([(11, 0), (20, 7), (20, 15), (11, 21), (2, 15), (2, 7)], 'd'); shape([(11, 1), (19, 15), (3, 15)], 'm'); shape([(11, 0), (3, 14), (2, 7)], 'e'); write(r, str(n), 10, 8, W)
    outline(im); return im

# Card art, 48 by 32

KIND = {'power': ('#16402f', '#1f6a4d'), 'drop': ('#143a56', '#1d5a86'), 'self': ('#35215a', '#5b3a8c'), 'attack': ('#4a1a10', '#8a3413')}
def scene(kind):
    im = Image.new('RGBA', (48, 32), KIND[kind][0]); r = rect(im)
    for x, y in ((3, 4), (12, 26), (40, 6), (44, 22), (24, 2), (6, 17)): r(x, y, 1, 1, KIND[kind][1])
    r(0, 28, 48, 4, KIND[kind][1]); return im, r
def paste(im, pic, x, y): im.alpha_composite(pic, (x, y))
def glow(r, x, y, size, edge, light):
    """An energy ball centered on x, y."""
    for dy in range(-size, size+1):
        for dx in range(-size, size+1):
            d = math.hypot(dx, dy)
            if d <= size: r(x+dx, y+dy, 1, 1, '#ffffff' if d <= size*0.35 else light if d <= size*0.7 else edge)
def focus(n):
    """The staff swells with power and the number jumps."""
    def draw(f):
        im, r = scene('power'); paste(im, idle('blue', f+1).crop((2, 0, 25, 32)), 0, 0)
        if f:
            for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0), (1, 1), (-1, 1), (1, -1)):
                for k in (7, 8, 9): r(17+dx*k, 7+dy*k, 1, 1, '#a5f0cb')
        glow(r, 17, 7, 5 if f else 2, '#4cc38a', '#a5f0cb')
        write(r, f'+{n}', 26, 12-f*7, '#ffffff' if f else '#a5f0cb', 3)
        for i in range(n if f else 0): sparkle(r, 30+i*6, 22, '#4cc38a')
        return im
    return draw
def restraint(n):
    """Chains snap tight and the power shrinks."""
    def draw(f):
        im, r = scene('drop'); paste(im, idle('blue', 1).crop((2, 0, 25, 32)), 0, 0)
        glow(r, 17, 7, 2 if f else 6, '#3f7fb0', '#8fc4e8')
        for y in ((5, 9) if f else (1, 13)):
            for x in range(11 if f else 8, 24 if f else 27, 3): r(x, y, 2, 1, '#e3e9f0'); r(x+2, y, 1, 1, '#6d7a88')
        if f:
            for x in (11, 22): r(x, 4, 1, 7, '#e3e9f0')
        write(r, f'-{n}', 26, 11 if f else 4, '#8fc4e8' if f else '#ffffff', 3)
        return im
    return draw
def art_shield(f):
    """A red bolt flies in and bursts on the bubble."""
    im, r = scene('self'); paste(im, idle('blue', f+1).crop((2, 0, 25, 32)), 5, 0); paste(im, bubble(f).resize((31, 32), 0), 0, 0)
    if f:
        burst(r, 31, 14, '#ffc9cd', '#ff5563', 8)
        for x, y in ((38, 4), (43, 9), (41, 22), (36, 25)): r(x, y, 2, 2, '#ff5563')
    else:
        r(36, 12, 12, 5, '#ff5563'); r(35, 13, 13, 3, '#ffc9cd'); r(34, 14, 14, 1, '#ffffff')
    return im
def hand(f):
    """A cupped hand reaching in from the left, palm toward the energy."""
    im, r = new(24, 32); c = C['blue']
    r(0, 12, 6, 11, c['m']); r(0, 19, 6, 4, c['d']); r(6, 11, 2, 13, GOLD)
    r(8, 10, 5, 14, SKIN); r(8, 21, 5, 3, SHADE)
    # Fingers curl over the top, the heel of the hand curls under.
    r(10, 7, 5, 4, SKIN); r(13, 5, 5, 3, SKIN); r(17, 5+f, 2, 3, SKIN); r(12, 10, 2, 1, SHADE); r(14, 7, 3, 1, SHADE)
    r(12, 22, 5, 3, SHADE); r(13, 21, 3, 2, SKIN)
    r(13, 12, 2, 6, SHADE)
    outline(im); return im
def art_constraint(f):
    """Two hands press wild energy into a small, bright ball."""
    im, r = scene('self'); size = 4 if f else 9
    glow(r, 24, 15, size, '#5b9bff', '#c4dcff')
    if f:
        for x, y in ((24, 3), (24, 4), (24, 26), (24, 25), (18, 8), (30, 8), (18, 22), (30, 22)): r(x, y, 1, 1, '#ffffff')
        r(23, 14, 3, 3, '#ffffff')
    else:
        for x, y in ((24, 2), (17, 4), (31, 4), (20, 27), (29, 26)): r(x, y, 2, 2, '#5b9bff')
    left = hand(f); x = 2 if f else -7
    if f:
        for side in (0, 45): r(side, 11, 3, 13, LINE); r(side, 12, 3, 7, C['blue']['m']); r(side, 19, 3, 4, C['blue']['d'])
    im.alpha_composite(left.crop((max(0, -x), 0, 24, 32)), (max(0, x), 0))
    right = left.transpose(Image.FLIP_LEFT_RIGHT); im.alpha_composite(right.crop((0, 0, 24-max(0, -x), 32)), (24-x, 0))
    return im
def art_discharge(f):
    """The staff overloads, then lightning carries it to the ground."""
    im, r = scene('self'); r(23, 13, 3, 15, WOOD); d = ImageDraw.Draw(im)
    if f:
        for side in (-1, 1):
            for bolt in ([(24, 8), (24+side*8, 5), (24+side*11, 14), (24+side*17, 11), (24+side*20, 27)], [(24, 9), (24+side*5, 15), (24+side*9, 17), (24+side*10, 27)]):
                d.line(bolt, fill='#ffb02e', width=3); d.line(bolt, fill='#fff7cf', width=1)
        for x in (3, 13, 33, 43): r(x, 26, 4, 2, '#ffe98a')
        glow(r, 24, 8, 3, '#ffb02e', '#ffe98a')
    else:
        glow(r, 24, 9, 8, '#ff6a1f', '#ffb02e')
        for x, y in ((13, 3), (34, 4), (12, 15), (35, 16)): r(x, y, 2, 2, '#ff6a1f')
    return im
def art_gamble(f):
    im, r = scene('self'); paste(im, die('red', 2, 'roll1' if f else 2), 13, 1 if f else 5); r(8, 26, 32, 2, GOLD)
    write(r, '1', 5, 10, GOLD, 2); write(r, '2', 38, 10, GOLD, 2); return im
def art_blast(f):
    """The beam shoots across and bursts into a +1."""
    im, r = scene('attack')
    if not f:
        paste(im, beam('red', 6, 0), 0, 0); r(16, 6, 5, 4, C['red']['l']); r(16, 7, 7, 2, '#ffffff'); write(r, '+1', 17, 17, '#8a3413', 2)
    else:
        for x in (0, 16): paste(im, beam('red', 6, 1), x, 0)
        burst(r, 37, 8, '#ffe98a', '#ff6a1f', 9); write(r, '+1', 17, 17, '#ffe98a', 2)
    return im
def art_hex(f):
    """The eye opens."""
    im, r = scene('attack'); d = ImageDraw.Draw(im); c = '#c58bff' if f else '#7a3fc0'
    for points in ([(24, 1), (37, 8), (37, 21), (24, 28), (11, 21), (11, 8)], [(24, 3), (35, 9), (35, 20), (24, 26), (13, 20), (13, 9)]): d.polygon(points, outline=c)
    if f:
        d.ellipse((15, 8, 33, 21), fill='#f4e8ff'); d.ellipse((20, 9, 28, 20), fill='#8a35dd'); r(23, 11, 3, 8, LINE); r(21, 11, 2, 2, '#ffffff')
        for x, y in ((5, 5), (43, 7), (6, 20), (42, 22)): sparkle(r, x, y, c); r(x-2, y+1, 5, 1, c)
    else:
        d.arc((15, 6, 33, 18), 20, 160, fill='#c58bff', width=2)
        for x in (18, 23, 28): r(x, 18 if x == 23 else 17, 1, 3, '#c58bff')
    return im
def art_enrage(f):
    im, r = scene('attack'); paste(im, die('red', 6, 'roll1' if f else 5), 1, 4-f*2); paste(im, die('red', 6, 3 if f else 'roll2'), 25, 5+f)
    for x in (22, 25): r(x, 2+f, 1, 4, '#ffb02e')
    return im
def art_fireball(f):
    """It roars across the card."""
    im, r = scene('attack'); paste(im, blaze(f), 16 if f else 4, 0)
    for i, (y, w) in enumerate(((7, 14), (13, 19), (20, 16), (24, 9))): r(0, y, max(2, w-(0 if f else 10)), 2, FIRE[i % 3])
    if f:
        for x, y in ((3, 3), (9, 17), (14, 26), (5, 10)): r(x, y, 2, 2, FIRE[1])
    return im
CARDS = {**{f'focus-{n}': focus(n) for n in (1, 2, 3)}, **{f'restraint-{n}': restraint(n) for n in (1, 2, 3)}, 'arcane-shield': art_shield, 'constraint': art_constraint,
         'discharge': art_discharge, 'gamble': art_gamble, 'arcane-blast': art_blast, 'hex': art_hex, 'enrage': art_enrage, 'fireball': art_fireball}

def main():
    for folder in ('wizards', 'dice', 'beams', 'effects', 'cards'):
        shutil.rmtree(OUT / folder, ignore_errors=True); (OUT / folder).mkdir(parents=True)
    for f in (1, 2):
        for k in C:
            for pose in (idle, cast, brace, win, bust, hit, shrug, down): pose(k, f).save(OUT / f'wizards/{k}-{pose.__name__}-{f}.png')
            staff(k, f).save(OUT / f'wizards/{k}-staff-{f}.png'); staff(k, f, True).save(OUT / f'wizards/{k}-staffset-{f}.png')
            for sides in (2, 4, 6, 8):
                beam(k, sides, f-1).save(OUT / f'beams/{k}-d{sides}-{f}.png'); die(k, sides, f'roll{f}').save(OUT / f'dice/{k}-d{sides}-roll-{f}.png')
        for effect in (flames, blaze, star, bubble): effect(f-1).save(OUT / f'effects/{effect.__name__}-{f}.png')
        for name, draw in CARDS.items(): draw(f-1).save(OUT / f'cards/{name}-{f}.png')
    for k in C:
        for sides in (2, 4, 6, 8):
            for n in range(1, sides+1): die(k, sides, n).save(OUT / f'dice/{k}-d{sides}-{n}.png')

if __name__ == '__main__':
    main()
