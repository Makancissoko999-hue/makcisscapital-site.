"""Fait parler un présentateur créé par IA : une image + une voix -> une vidéo (Ditto, Apache 2.0), sur un simple processeur.

Le détecteur InsightFace livré avec Ditto interdit l'usage commercial : il n'est ni téléchargé ni utilisé.
MediaPipe (Google, Apache 2.0) trouve le visage à sa place.
"""
import math
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import torch

DITTO = Path(__file__).resolve().parent.parent / "ditto"
sys.path.insert(0, str(DITTO))
torch.set_num_threads(max(1, __import__("os").cpu_count() or 1))

import core.atomic_components.source2info as s2i  # noqa: E402
from core.utils.crop import crop_image  # noqa: E402


class Rien:
    def __init__(self, *a, **k):
        pass


s2i.InsightFaceDet = s2i.Landmark106 = Rien
# Repères MediaPipe : œil gauche et droit de l'image, nez, coins de la bouche
CINQ = [(33, 133), (362, 263), (1,), (61,), (291,)]


def _cadrer(self, img, last_lmk=None, **k):
    if last_lmk is None:
        h, w = img.shape[:2]
        cote = min(w, h)
        lm = self.landmark478(np.ascontiguousarray(img[:cote, :cote]) if w <= h else img)
        assert lm.size, "aucun visage trouvé"
        pts = lm[0][:, :2] * cote
        depart = np.stack([pts[list(i)].mean(0) for i in CINQ]).astype(np.float32)
        ech = 4.2
    else:
        depart, ech = last_lmk, 1.5
    for _ in range(3):                                                       # on recentre jusqu'à un cadrage stable
        c = crop_image(img, depart, dsize=self.landmark203.dsize, scale=ech, vy_ratio=-0.1, pt_crop_flag=False)
        depart, ech = self.landmark203(c["img_crop"], c["M_c2o"]), 1.5
    r = crop_image(img, depart, dsize=512, scale=k.get("crop_scale", 2.3), vx_ratio=k.get("crop_vx_ratio", 0), vy_ratio=k.get("crop_vy_ratio", -0.125), flag_do_rot=k.get("crop_flag_do_rot", True), pt_crop_flag=False)
    return r["img_crop"], r["M_c2o"], depart


s2i.Source2Info._crop = _cadrer

import core.atomic_components.cfg as cfgm  # noqa: E402
_lire = cfgm.load_pkl


def _sur_processeur(p):
    c = _lire(p)
    for bloc in list(c["base_cfg"].values()) + [c["audio2motion_cfg"]]:
        if "device" in bloc:
            bloc["device"] = "cpu"
    return c


cfgm.load_pkl = _sur_processeur
from stream_pipeline_offline import StreamSDK  # noqa: E402

_sdk = None


def faire_parler(image, son, sortie, graine=7, crop=2.3):
    """son : wav. Rend la vidéo muette du présentateur, 25 images par seconde."""
    global _sdk
    import librosa
    np.random.seed(graine)
    torch.manual_seed(graine)
    if _sdk is None:
        _sdk = StreamSDK(str(DITTO / "checkpoints/ditto_cfg/v0.4_hubert_cfg_pytorch.pkl"), str(DITTO / "checkpoints/ditto_pytorch"))
    t = time.time()
    audio, _ = librosa.load(str(son), sr=16000)
    n = math.ceil(len(audio) / 16000 * 25)
    # image : tout est animé. Plan filmé (mp4) : le corps, la tête et les yeux restent ceux du plan, seules les lèvres suivent la voix
    _sdk.setup(str(image), str(sortie), crop_scale=crop, **({"template_n_frames": n} if str(image).endswith(".mp4") else {}))
    _sdk.setup_Nd(N_d=n, ctrl_info={})
    _sdk.audio2motion_queue.put(_sdk.wav2feat.wav2feat(audio))
    _sdk.close()
    Path(str(sortie) + ".tmp.mp4").rename(sortie)
    print(f"{n} images en {time.time() - t:.0f} s, soit {(time.time() - t) / n:.2f} s par image")
    return n
