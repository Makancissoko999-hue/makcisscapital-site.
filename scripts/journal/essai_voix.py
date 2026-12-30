"""Compare des voix libres pour le journal : la même phrase, plusieurs moteurs. Une machine réécoute (Whisper) et compte les mots mal dits."""
import re, sys, time, json, os
from pathlib import Path
import numpy as np, soundfile as sf
T = {"fr": "Bonjour, et bienvenue sur Maxis TV. En ce moment, nos radars suivent trois mille trois cent vingt-trois achats publics ouverts, dans trente-cinq pays. L'Allemagne arrive en tête. En Espagne, l'automobile achète le plus. Notre conseil : regardez d'abord la date limite.",
     "es": "Buenos días y bienvenido a Maxis TV. Ahora mismo, nuestros radares siguen tres mil trescientas veintitrés compras públicas abiertas, en treinta y cinco países. Alemania va en cabeza. En España, el sector del automóvil es el que más compra. Nuestro consejo: mira primero la fecha límite.",
     "en": "Good morning, and welcome to Maxis TV. Right now, our radars are tracking three thousand three hundred and twenty-three open public tenders, in thirty-five countries. Germany comes first. In Spain, the car sector buys the most. Our advice: check the deadline first."}
S = Path("sortie"); S.mkdir(exist_ok=True); moteur = sys.argv[1]
def garde(nom, g, a, sr, dt):
    a = np.asarray(a).squeeze(); sf.write(S / f"{g}-{nom}.wav", a, sr); print(g, nom, round(len(a) / sr, 1), "s de son en", round(dt, 1), "s", flush=True)
if moteur == "supertonic":
    from supertonic import TTS
    t = TTS(auto_download=True)
    for g in T:
        for v in ("F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"):
            d = time.time(); a, _ = t.synthesize(T[g], voice_style=t.get_voice_style(voice_name=v), lang=g, total_steps=16); garde("supertonic-" + v, g, a, t.sample_rate if hasattr(t, "sample_rate") else 44100, time.time() - d)
elif moteur == "pocket":
    from pocket_tts import TTSModel
    for g, l in (("fr", "french_24l"), ("es", "spanish_24l"), ("en", "english")):
        m = TTSModel.load_model(l)
        for v in ("marius", "javert", "stuart_bell", "peter_yearsley", "bill_boerst", "charles", "michael"):
            try: d = time.time(); s = m.get_state_for_audio_prompt(v); a = m.generate_audio(s, T[g]); garde("pocket-" + v, g, a.numpy(), m.sample_rate, time.time() - d)
            except Exception as e: print("échec", g, v, repr(e)[:200], flush=True)
elif moteur == "qwen":
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", device_map="cpu", dtype=torch.float32)
    for g, l in (("fr", "French"), ("es", "Spanish"), ("en", "English")):
        for v in ("Ryan", "Aiden", "Eric"):
            try: d = time.time(); a, sr = m.generate_custom_voice(text=T[g], language=l, speaker=v, instruct="Warm, confident television news presenter, natural and human."); garde("qwen-" + v, g, a[0], sr, time.time() - d)
            except Exception as e: print("échec", g, v, repr(e)[:200], flush=True)
elif moteur == "chatterbox":
    import torch
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    m = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
    for g in T:
        morceaux = []; d = time.time()
        for p in re.split(r"(?<=\.) ", T[g]): torch.manual_seed(7); morceaux += [m.generate(p, language_id=g, exaggeration=.5, cfg_weight=.5).squeeze().numpy(), np.zeros(int(.25 * m.sr))]
        garde("chatterbox", g, np.concatenate(morceaux), m.sr, time.time() - d)
else:
    from kokoro_onnx import Kokoro
    k = Kokoro("voix-modele/kokoro-v1.0.onnx", "voix-modele/voices-v1.0.bin")
    for g, l, V in (("fr", "fr-fr", ["ff_siwis"]), ("es", "es", ["ef_dora", "em_alex"]), ("en", "en-us", ["af_heart", "am_michael", "af_bella"])):
        for v in V: d = time.time(); a, sr = k.create(T[g], voice=v, speed=1.0, lang=l); garde("kokoro-" + v, g, a, sr, time.time() - d)
from faster_whisper import WhisperModel
import difflib
w = WhisperModel("medium", device="cpu", compute_type="int8"); net = lambda s: re.findall(r"\w+", s.lower()); R = {}
for f in sorted(S.glob("*.wav")):
    g = f.name[:2]; seg, _ = w.transcribe(str(f), language=g, beam_size=5); seg = list(seg); dit = " ".join(x.text for x in seg)
    from num2words import num2words
    dit = re.sub(r"\d[\d  .,]*\d|\d", lambda x: num2words(int(re.sub(r"\D", "", x.group())), lang=g), dit); a, b = net(T[g].replace("-", " ")), net(dit.replace("-", " "))
    R[f.stem] = [round(difflib.SequenceMatcher(None, a, b, autojunk=False).ratio(), 3), round(float(np.exp(np.mean([x.avg_logprob for x in seg]))), 3)]; print(f.stem, R[f.stem], dit[:400], flush=True)
(S / f"notes-{moteur}.json").write_text(json.dumps(R, indent=1))
