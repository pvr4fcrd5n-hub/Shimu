#!/usr/bin/env python3
"""PLACEHOLDER VOICE. A free local voice (kokoro-onnx), only to try the tools and the game without a real
recording. What it makes is never put online: the family chooses the voice of the game.

  python free_voice.py --models <dir with kokoro-v1.0.onnx and voices-v1.0.bin> [--voice ef_dora] batch-01.json ...

Reads batch-NN.txt next to each batch-NN.json and writes batch-NN.wav, one take for the whole batch.
"""
import argparse, json, os

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

a = argparse.ArgumentParser()
a.add_argument("--models", required=True)
a.add_argument("--voice")
a.add_argument("batches", nargs="+")
o = a.parse_args()
k = Kokoro(os.path.join(o.models, "kokoro-v1.0.onnx"), os.path.join(o.models, "voices-v1.0.bin"))
noise = np.random.default_rng(1)
for path in o.batches:
    lang = json.load(open(path))["lang"]
    voice = o.voice or ("ef_dora" if lang == "es" else "af_heart")
    out, rate = [], 24000
    for line in open(path[:-5] + ".txt").read().strip().split("\n\n"):
        sound, rate = k.create(line, voice=voice, speed=0.92, lang="es-419" if lang == "es" else "en-us")
        out += [sound, noise.normal(0, 0.0004, int(rate * 0.55)).astype(np.float32)]
    whole = np.concatenate(out)
    sf.write(path[:-5] + ".wav", whole, rate)
    print(path[:-5] + ".wav", round(len(whole) / rate), "s", flush=True)
