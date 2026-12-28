"""Voix (Kokoro, licence Apache 2.0) et musique originale calculée ici : rien à créditer, rien à payer."""
import json, sys
import numpy as np, soundfile as sf
SR = 48000
V = {
 'bougie': ('ff_siwis', 'fr-fr', .94, ["Le soir tombe.", "Allumez la bougie figuier.", "Cire de soja, mèche en coton.", "Quarante heures de calme.", "Bougie Figuier. Fabriquée à la main."]),
 'arroz': ('ef_dora', 'es', 1.0, ["¿Domingo sin plan?", "Arroz de marisco, hecho al momento.", "Para dos, en la terraza.", "Veintiséis euros, con postre.", "Reserva tu mesa hoy."]),
 'clean': ('af_heart', 'en-us', 1.0, ["Monday. And your home is already clean.", "Pick a day.", "Pick your hours.", "We bring everything.", "Book your first clean today."]),
}
rng = np.random.default_rng(7)
def corde(f, d, doux=.5):  # corde pincée
    n = int(SR * d); p = max(2, int(SR / f)); b = rng.uniform(-1, 1, p)
    for _ in range(int(2 + 8 * doux)): b = (b + np.roll(b, 1)) / 2
    b -= b.mean(); b /= abs(b).max() + 1e-9; o = np.empty(n); q = .996
    for i in range(0, n, p): o[i:i + p] = b[:min(p, n - i)]; b = q * (b + np.roll(b, 1)) / 2
    return o * np.exp(-np.arange(n) / SR * 1.6)
def bois(f, d):  # marimba
    t = np.arange(int(SR * d)) / SR; return (np.sin(2*np.pi*f*t)*np.exp(-t*6) + .35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*16)) * np.minimum(1, t*400)
def nappe(fs, d):
    t = np.arange(int(SR * d)) / SR; e = np.minimum(1, t/1.2) * np.minimum(1, (d-t)/1.2); return sum(np.sin(2*np.pi*f*k*t + .3*np.sin(2*np.pi*.2*t))/(k*k) for f in fs for k in (.998, 1.002, 2)) * e / len(fs) / 2
def coup(kind):
    t = np.arange(int(SR*.25)) / SR
    if kind == 'k': return np.sin(2*np.pi*(48*t + 14*(1-np.exp(-t*30)))) * np.exp(-t*16)
    return rng.normal(0, 1, len(t)) * np.exp(-t*(60 if kind == 'h' else 28)) * .35
M = lambda n: 440 * 2 ** ((n - 69) / 12)
def musique(nom, d):
    o = np.zeros(int(SR * (d + 4)))
    def met(x, t, g):
        i = int(t * SR)
        if i < len(o): x = x[:len(o) - i]; o[i:i + len(x)] += g * x
    if nom == 'bougie':
        A = [[57, 60, 64, 71], [53, 60, 64, 69], [48, 55, 64, 67], [55, 59, 62, 69]]; b = 60 / 72
        for m in range(int(d / (4 * b)) + 1):
            a = A[m % 4]; met(nappe([M(x) for x in a], 4 * b + 1.2), m * 4 * b, .28); met(corde(M(a[0] - 12), 3, .9), m * 4 * b, .3)
            for k, x in enumerate([0, 2, 3, 1, 2, 3]): met(corde(M(a[x] + 12), 2.4, .8), (m * 4 + k * .66) * b, .2)
    elif nom == 'arroz':
        A = [[52, 59, 64, 68, 71], [53, 60, 65, 69, 72], [55, 62, 67, 71, 74], [53, 60, 65, 69, 72]]; b = 60 / 104
        for m in range(int(d / (4 * b)) + 1):
            a = A[m % 4]
            for q, g in ((0, 1), (1.5, .6), (2, .8), (3, .7), (3.5, .6)):
                for k, x in enumerate(a if q != 2 else a[::-1]): met(corde(M(x), 1.4, .25), (m * 4 + q) * b + k * .013, .17 * g)
            for q in range(8): met(coup('h' if q % 2 == 0 else 'c'), (m * 4 + q / 2) * b, .10 if q % 4 == 3 else .05)
            for q in (0, 2.5): met(coup('k'), (m * 4 + q) * b, .4)
    else:
        A = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]; b = 60 / 116
        for m in range(int(d / (4 * b)) + 1):
            a = A[m % 4]; met(corde(M(a[0] - 24), 1.8, .8), m * 4 * b, .35); met(corde(M(a[0] - 24), 1.4, .8), (m * 4 + 2.5) * b, .28)
            for q, x in ((0, 0), (.5, 2), (1, 3), (1.5, 1), (2.5, 2), (3, 3), (3.5, 2)): met(bois(M(a[x] + 12), .8), (m * 4 + q) * b, .22)
            for q in range(4): met(coup('k'), (m * 4 + q) * b, .32); met(coup('h'), (m * 4 + q + .5) * b, .08)
            for q in (1, 3): met(coup('c'), (m * 4 + q) * b, .10)
    # petite salle
    for r, g in ((.031, .22), (.047, .18), (.079, .13), (.113, .09)): k = int(r * SR); o[k:] += g * o[:-k]
    o = o[:int(SR * d)]; o[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR)); return o / (abs(o).max() + 1e-9)
if __name__ == '__main__':
    from kokoro_onnx import Kokoro
    K = Kokoro('voix/kokoro-v1.0.int8.onnx', 'voix/voices-v1.0.bin')
    for nom in sys.argv[1:] or V:
        voix, lg, vit, L = V[nom]; t = .45; pistes = []; debuts = []
        for i, s in enumerate(L):
            a, sr = K.create(s, voice=voix, speed=vit, lang=lg); a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a)
            debuts.append(round(t, 3)); pistes.append((t, a)); t += max(len(a) / SR + .55, 2.5)
        d = round(t + 1.6, 2); v = np.zeros(int(SR * d))
        for x, a in pistes: i = int(x * SR); a = a[:len(v) - i]; v[i:i + len(a)] += a
        v *= .82 / abs(v).max(); w = int(.12 * SR); env = np.convolve(abs(v) > .02, np.ones(w) / w, 'same'); m = musique(nom, d) * (.42 - .27 * np.clip(env * 1.4, 0, 1))
        s = v + m; s *= .93 / abs(s).max(); sf.write(nom + '.wav', s, SR); json.dump({'d': d, 't': debuts}, open(nom + '.json', 'w')); print(nom, d, debuts, 'rms', round(float(np.sqrt((s**2).mean())), 3))
