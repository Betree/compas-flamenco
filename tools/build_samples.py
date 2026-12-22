#!/usr/bin/env python3
"""Fabrique les sons de l'app à partir de deux banques CC0 (domaine public) :

- cajón et nudillos : https://github.com/sgossner/VCSL
- palmas : https://github.com/sfzinstruments/body_percussion

    pip install numpy scipy soundfile
    python3 tools/build_samples.py chemin/vers/VCSL chemin/vers/body_percussion

Sorties : public/audio/palmas.wav (stéréo), public/audio/percu.wav (mono) et
src/audio/sprite.json

Les palmas gardent leurs deux micros et la pièce où elles ont été jouées : c'est
ce qui les fait sonner vraies. On n'y touche presque pas. Il y a deux palmeros,
chacun avec ses propres prises, pour qu'on entende deux personnes.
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


def load_stereo(path):
    x, sr = sf.read(path, always_2d=True)
    return resample_poly(x, SR, sr, axis=0) if sr != SR else x


def shaped(gain, x):
    return gain[:, None] * x if x.ndim > 1 else gain * x


def trim(x, seconds, threshold=0.08):
    """Cale l'attaque à PRE échantillons du début et fond la fin."""
    loud = np.abs(x).max(axis=1) if x.ndim > 1 else np.abs(x)
    onset = int(np.argmax(loud > loud.max() * threshold))
    n = int(seconds * SR)
    out = np.zeros((n, *x.shape[1:]))
    start = max(0, onset - PRE)
    take = x[start : start + n - (PRE - (onset - start))]
    out[PRE - (onset - start) :][: len(take)] = take
    gain = np.ones(n)
    gain[: PRE // 2] = np.linspace(0, 1, PRE // 2)
    tail = n // 3
    gain[-tail:] = np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    return shaped(gain, out)


def pitch(x, ratio):
    """Change la taille de la main ou de la caisse (hauteur et durée ensemble)."""
    pos = np.arange(0, len(x) - 1, ratio)
    grid = np.arange(len(x))
    if x.ndim > 1:
        return np.stack([np.interp(pos, grid, ch) for ch in x.T], axis=1)
    return np.interp(pos, grid, x)


def peak(x, freq, gain_db, q):
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * freq / SR
    alpha = np.sin(w) / (2 * q)
    b = [1 + alpha * a, -2 * np.cos(w), 1 - alpha * a]
    c = [1 + alpha / a, -2 * np.cos(w), 1 - alpha / a]
    return lfilter(np.array(b) / c[0], np.array(c) / c[0], x, axis=0)


def band(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, kind, fs=SR, output="sos"), x, axis=0)


def decay(x, tau):
    t = np.maximum(0, np.arange(len(x)) - PRE) / SR
    return shaped(np.exp(-t / tau), x)


def level(x, target=0.16):
    """Égalise le niveau perçu (énergie des 60 premières ms, graves atténués)."""
    heard = band(x, "highpass", 90)
    rms = np.sqrt(np.mean(heard[: int(0.06 * SR)] ** 2))
    x = x * target / rms
    top = np.abs(x).max()
    return x * min(1, 0.95 / top)


def body(lib, name, count):
    folder = lib / "Samples" / "body"
    return [trim(load_stereo(folder / f"{name}_rr{i}.wav"), 0.45) for i in range(1, count + 1)]


def build_palmas(lib):
    """Quatre jeux de prises : claras et sordas, pour deux palmeros (a et b)."""
    hands = body(lib, "handclap_vl2", 6)
    fingers = body(lib, "fingerclap_vl2", 6)
    hollow = body(lib, "handclap_vl1", 4)
    unit = lambda x: x / np.sqrt(np.mean(x[: int(0.03 * SR)] ** 2))
    out = {}

    def dry(x, presence, tau):
        """Palma seca : du corps vers 1,5 kHz, moins de souffle, pièce resserrée."""
        x = peak(peak(band(x, "highpass", 180), presence, 3.5, 0.9), 6500, -5, 0.6)
        return level(trim(decay(x, tau), 0.32), 0.07)

    # Claras, premier palmero : la main pleine.
    out["clara_a"] = [dry(x, 1300, 0.14) for x in hands]

    # Claras, second palmero : les doigts sur la paume, plus claquant, avec un peu de corps.
    out["clara_b"] = []
    for n, x in enumerate(fingers):
        under = pitch(hands[(n + 2) % 6], 1.07)
        m = min(len(x), len(under))
        out["clara_b"].append(dry(unit(x)[:m] + 0.7 * unit(under)[:m], 1750, 0.12))

    # Sordas : mains creuses frappées doucement, aigus feutrés.
    def muffled(x, ratio, air):
        y = pitch(x, ratio)
        return level(trim(decay(peak(band(y, "highpass", 130), 6000, air, 0.5), 0.13), 0.32), 0.07)

    out["sorda_a"] = [muffled(hollow[n % 4], r, -7) for n, r in enumerate((1, 1, 1, 1, 0.95, 1.05))]
    out["sorda_b"] = [muffled(hollow[n % 4], r, -9) for n, r in enumerate((0.88, 0.9, 0.86, 0.89, 0.93, 0.84))]
    return out


def write(name, sounds):
    """Met les prises bout à bout et renvoie leur position [début, durée] en secondes."""
    chunks, sprite, pos = [], {}, 0
    for key, takes in sounds.items():
        sprite[key] = []
        for x in takes:
            sprite[key].append([round(pos / SR, 5), round(len(x) / SR, 5)])
            chunks += [x, np.zeros((GAP, *x.shape[1:]))]
            pos += len(x) + GAP
    path = ROOT / "public/audio" / f"{name}.wav"
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(path, np.concatenate(chunks), SR, subtype="PCM_16")
    print(name, {k: len(v) for k, v in sounds.items()}, f"{path.stat().st_size / 1e6:.2f} Mo")
    return sprite


def main():
    lib = Path(sys.argv[1]) / "Idiophones" / "Struck Idiophones"
    cajon = {p.stem[6:]: load(p) for p in sorted((lib / "Cajon").glob("*.wav"))}
    out = {}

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

    sprites = {"palmas": write("palmas", build_palmas(Path(sys.argv[2]))), "percu": write("percu", out)}
    lines = [",\n".join(f'    "{k}": {json.dumps(v)}' for k, v in s.items()) for s in sprites.values()]
    (ROOT / "src/audio").mkdir(parents=True, exist_ok=True)
    (ROOT / "src/audio/sprite.json").write_text(
        "{\n" + ",\n".join(f'  "{k}": {{\n{v}\n  }}' for k, v in zip(sprites, lines)) + "\n}\n")


if __name__ == "__main__":
    main()
