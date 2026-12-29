"""Tire de chaque photo ses propres couleurs : une nuit, un clair, une teinte douce et un accent lisible."""
import colorsys
from PIL import Image


def lum(c):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = (f(x) for x in c); return .2126 * r + .7152 * g + .0722 * b


def contraste(a, b):
    a, b = sorted((lum(a), lum(b))); return (b + .05) / (a + .05)


hexa = lambda c: "#" + "".join(f"{round(max(0, min(1, x)) * 255):02x}" for x in c)


def teintes(im):
    p = im.convert("RGB").resize((90, 90)); cases = [[0, 0.0, 0.0, 0.0] for _ in range(24)]; somme = 0
    for r, g, b in p.getdata():
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        if .12 < l < .92 and s > .18:
            w = s * (1 - abs(l - .5)); c = cases[int(h * 24) % 24]; c[0] += w; c[1] += h * w; c[2] += s * w; c[3] += l * w; somme += w
    k = max(cases, key=lambda c: c[0])
    if k[0] < 40: h, s, l = .08, .06, .5   # photo presque sans couleur : on reste sobre
    else: h, s, l = k[1] / k[0], min(.78, k[2] / k[0] + .12), k[3] / k[0]
    hls = lambda l, s: colorsys.hls_to_rgb(h, l, s)
    nuit, clair, doux = hls(.095, min(s, .32)), hls(.965, min(s, .30)), hls(.865, min(s, .42)); accent = hls(min(.62, max(.42, l)), s)
    sur = nuit if contraste(accent, nuit) >= contraste(accent, (1, 1, 1)) else (1, 1, 1)
    n = min(.62, max(.42, l))
    while contraste(accent, sur) < 4.6 and .2 < n < .85: n += .02 if sur == nuit else -.02; accent = hls(n, s)
    fonce, n = accent, .45
    while contraste(fonce, clair) < 4.6 and n > .1: fonce = hls(n, s); n -= .02
    return dict(n=hexa(nuit), c=hexa(clair), t=hexa(doux), a=hexa(accent), sa=hexa(sur), af=hexa(fonce))
