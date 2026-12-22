#!/usr/bin/env python3
"""Fabrique le sprite audio de l'app à partir des enregistrements CC0 de la
Versilian Community Sample Library (https://github.com/sgossner/VCSL).

    pip install numpy scipy soundfile
    git clone --depth 1 https://github.com/sgossner/VCSL
    python3 tools/build_samples.py chemin/vers/VCSL

Sorties : public/audio/samples.wav et src/audio/sprite.json

Il n'y a que quelques prises de palmas dans la banque. On en dérive d'autres
« mains » (taille, creux, égalisation, extinction légèrement différents) pour que
deux frappes consécutives ne soient jamais identiques.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter, resample_poly, sosfilt

SR = 44100
PRE = int(0.0015 * SR)  # marge avant l'attaque, identique pour tous les sons
GAP = int(0.02 * SR)
ROOT = Path(__file__).resolve().parent.parent
rng = np.random.default_rng(1207)


def load(path):
    x, sr = sf.read(path)
    x = x.mean(axis=1) if x.ndim > 1 else x
    return resample_poly(x, SR, sr) if sr != SR else x


def trim(x, seconds, threshold=0.08):
    """Cale l'attaque à PRE échantillons du début et fond la fin."""
    onset = int(np.argmax(np.abs(x) > np.abs(x).max() * threshold))
    x = np.concatenate([np.zeros(PRE), x])[onset:]
    n = int(seconds * SR)
    x = np.pad(x, (0, max(0, n - len(x))))[:n].copy()
    fade_in = PRE // 2
    x[:fade_in] *= np.linspace(0, 1, fade_in)
    tail = n // 3
    x[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    return x


def pitch(x, ratio):
    """Change la taille de la main ou de la caisse (hauteur et durée ensemble)."""
    pos = np.arange(0, len(x) - 1, ratio)
    return np.interp(pos, np.arange(len(x)), x)


def peak(x, freq, gain_db, q):
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * freq / SR
    alpha = np.sin(w) / (2 * q)
    b = [1 + alpha * a, -2 * np.cos(w), 1 - alpha * a]
    c = [1 + alpha / a, -2 * np.cos(w), 1 - alpha / a]
    return lfilter(np.array(b) / c[0], np.array(c) / c[0], x)


def band(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, kind, fs=SR, output="sos"), x)


def decay(x, tau):
    t = np.maximum(0, np.arange(len(x)) - PRE) / SR
    return x * np.exp(-t / tau)


def level(x, target=0.16):
    """Égalise le niveau perçu (énergie des 60 premières ms, graves atténués)."""
    heard = band(x, "highpass", 90)
    rms = np.sqrt(np.mean(heard[: int(0.06 * SR)] ** 2))
    x = x * target / rms
    top = np.abs(x).max()
    return x * min(1, 0.95 / top)


def main():
    lib = Path(sys.argv[1]) / "Idiophones" / "Struck Idiophones"
    claps = {i: trim(load(lib / "Claps" / f"SoloClap_vl{i}.wav"), 0.26) for i in (1, 2, 3, 4)}
    cajon = {p.stem[6:]: load(p) for p in sorted((lib / "Cajon").glob("*.wav"))}
    out = {}

    # Palmas claras : doigts contre la paume, son sec et brillant.
    for layer, takes, air in (("clara", (4, 3), 5.0), ("clara_soft", (2, 3), 1.5)):
        out[layer] = []
        for n in range(8 if layer == "clara" else 6):
            a, b = claps[takes[n % 2]], claps[takes[(n + 1) % 2]]
            x = pitch(a, rng.uniform(0.9, 1.1))
            y = pitch(b, rng.uniform(0.92, 1.14))
            m = min(len(x), len(y))
            x = x[:m] / np.abs(x).max() + rng.uniform(0.1, 0.35) * y[:m] / np.abs(y).max()
            x = peak(x, rng.uniform(1100, 1700), rng.uniform(-3, 4), 1.4)
            x = peak(x, rng.uniform(2300, 3400), rng.uniform(-2, 4), 1.6)
            x = peak(x, rng.uniform(5200, 7500), air + rng.uniform(-1.5, 2), 0.8)
            x = decay(band(x, "highpass", 320), rng.uniform(0.12, 0.3))
            out[layer].append(level(trim(x, 0.2)))

    # Palmas sordas : mains creuses, la cavité résonne dans le bas médium.
    out["sorda"] = []
    for n in range(8):
        x = pitch(claps[(1, 2, 4)[n % 3]], rng.uniform(0.6, 0.76))
        cavity = rng.uniform(430, 640)
        x = band(x, "lowpass", rng.uniform(1500, 2100))
        x = peak(x, cavity, rng.uniform(13, 17), 1.5)
        x = peak(x, cavity * rng.uniform(2.1, 2.5), rng.uniform(1, 4), 2)
        x = decay(band(x, "highpass", 180), rng.uniform(0.05, 0.075))
        out["sorda"].append(level(trim(x, 0.2)))

    # Cajón : prises d'origine, seulement recadrées. hit1 = bord, hit3/hit2 = centre.
    def takes(*names, seconds):
        return [level(trim(cajon[n], seconds)) for n in names]

    # Le grave est à 80 Hz, inaudible sur un haut-parleur de téléphone. On ajoute le
    # bois de la caisse : ses harmoniques, et une touche du bord frappé doucement.
    def wood(x, amount):
        top = np.abs(x).max()
        harmonics = band(band(np.tanh(4 * x / top), "highpass", 170), "lowpass", 900)
        edge = band(trim(cajon["hit1_mp_rr1"], 0.42), "highpass", 220)
        edge = decay(edge / np.abs(edge).max(), 0.05)
        return level(x / top + amount * harmonics + 0.55 * amount * edge)

    out["bass"] = [wood(x, a) for x, a in zip(
        takes("hit3_f_rr1", "hit3_f_rr2", "hit2_f_rr1", "hit2_f_rr2", seconds=0.42), (1.25, 1.4, 1.2, 1.35))]
    out["bass_soft"] = [wood(x, a) for x, a in zip(
        takes("hit3_mp_rr1", "hit3_mp_rr2", "hit2_mp_rr1", "hit2_mp_rr2", seconds=0.42), (1.0, 1.1, 0.95, 1.05))]
    out["slap"] = [
        level(peak(peak(x, 3600, 7, 0.7), 110, -5, 0.8))
        for x in takes("hit1_fff_rr1", "hit1_fff_rr2", "hit1_f_rr1", "hit1_f_rr2", seconds=0.3)
    ]
    out["tap"] = [
        level(band(trim(pitch(cajon[n], r), 0.16), "highpass", 200))
        for n, r in (("hit1_mp_rr1", 1.0), ("hit1_mp_rr2", 1.05), ("hit1_f_rr1", 1.12), ("hit1_f_rr2", 0.96))
    ]

    # Nudillos : phalanges sur le bois d'une table.
    out["nudillo"] = []
    names = ("hit1_mp_rr1", "hit1_f_rr2", "hit1_mp_rr2", "hit1_f_rr1", "hit1_fff_rr1")
    for n, r in zip(names, (1.28, 1.36, 1.22, 1.31, 1.4)):
        x = band(pitch(cajon[n], r), "highpass", 330)
        x = peak(x, rng.uniform(820, 980), 5, 2.2)
        x = peak(x, rng.uniform(2300, 2900), 6, 1)
        out["nudillo"].append(level(trim(decay(trim(x, 0.18), 0.045), 0.14)))

    chunks, sprite, pos = [], {}, 0
    for name, sounds in out.items():
        sprite[name] = []
        for x in sounds:
            sprite[name].append([round(pos / SR, 5), round(len(x) / SR, 5)])
            chunks += [x, np.zeros(GAP)]
            pos += len(x) + GAP
    audio = np.concatenate(chunks)
    (ROOT / "public/audio").mkdir(parents=True, exist_ok=True)
    (ROOT / "src/audio").mkdir(parents=True, exist_ok=True)
    sf.write(ROOT / "public/audio/samples.wav", audio, SR, subtype="PCM_16")
    lines = ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in sprite.items())
    (ROOT / "src/audio/sprite.json").write_text("{\n" + lines + "\n}\n")
    print({k: len(v) for k, v in out.items()}, f"{pos / SR:.1f}s, {pos * 2 / 1e6:.2f} Mo")


if __name__ == "__main__":
    main()
