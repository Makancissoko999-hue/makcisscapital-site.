"""Le rythme : trouver les temps d'une musique et le meilleur moment pour commencer. Les coupes des films tombent dessus."""
import subprocess
from pathlib import Path
import numpy as np
SR, PAS = 22050, 256


def lire(f):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True, timeout=120).stdout
    return np.frombuffer(b, np.float32)


def tempo(x):
    """Rend (durée d'un temps entre 0,48 et 0,75 s, position du premier temps, force des attaques)."""
    n = (len(x) - 1024) // PAS; F = np.lib.stride_tricks.sliding_window_view(x, 1024)[::PAS][:n] * np.hanning(1024)
    S = np.log1p(40 * np.abs(np.fft.rfft(F, axis=1))[:, 1:200]); a = np.maximum(np.diff(S, axis=0), 0).sum(1); a = np.maximum(a - np.convolve(a, np.ones(43) / 43, "same"), 0); d = PAS / SR
    ac = np.correlate(a, a, "full")[len(a) - 1:] if len(a) < 9000 else np.fft.irfft(np.abs(np.fft.rfft(a, 2 * len(a))) ** 2)[:len(a)]
    def note(b): k = np.arange(1, 9) * b / d; k = k[k < len(ac) - 2]; return np.interp(k, np.arange(len(ac)), ac).mean()
    B = np.arange(.48, .75, .0005); b = float(max(B, key=note)); g = np.arange(0, b, d); t = np.arange(len(a)) * d
    gr = np.r_[0, np.maximum(np.diff(S[:, :8].sum(1)), 0)][:len(a)]   # la grosse caisse donne le temps, pas la cymbale
    def phase(p): return np.interp(np.arange(p, t[-1], b), t, gr).sum()
    return b, float(max(g, key=phase)), a


def preparer(f, sortie, duree):
    """Coupe la musique : elle commence sur un temps, là où elle est la plus vivante. Rend la durée d'un temps."""
    x = lire(f); b, p, _ = tempo(x); T = len(x) / SR; e = np.cumsum(np.r_[0, x.astype(np.float64) ** 2]); best, ou = -1, p
    for t in np.arange(p, max(p + .01, T - duree - 1), 4 * b):
        i = int(t * SR); v = e[min(len(x), i + int(duree * SR))] - e[i]; debut = e[min(len(x), i + 2 * SR)] - e[i]; v = v / duree + .6 * debut / 2
        if v > best * 1.02: best, ou = v, t
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{ou:.3f}", "-i", str(f), "-t", f"{duree + 2:.2f}", str(sortie)], check=True, timeout=120); return round(b, 4)
