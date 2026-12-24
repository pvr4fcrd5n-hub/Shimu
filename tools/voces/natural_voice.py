#!/usr/bin/env python3
"""The friends' voices in English, made here with the natural voice of the game (docs/VOICES.md): free, and the same voice
that a device with the download has. For lines that never change and are heard by everybody: the chats.

  python natural_voice.py --model <folder with model.q8.gguf> --voices <folder with Zoey.safetensors, …> [--take 2] batch-01.json ...

Reads the batches of pack.mjs --natural (which spells the words this voice says wrong: src/audio/spellEnglish.ts) and writes batch-NN.wav (one take, a rest between two lines), which cut.mjs cuts, levels and listens to.
`--take`: another go at the same lines, a little different (for those cut.mjs was in doubt about: pack them again with --only).
Needs a python with `ptts`, `numpy`, and ffmpeg with rubberband. Who has which voice comes from src/audio/natural.ts.
"""
import argparse, json, os, re, subprocess

import numpy as np
import ptts

RATE = 24000
a = argparse.ArgumentParser()
a.add_argument("--model", required=True)
a.add_argument("--voices", required=True)
a.add_argument("--take", type=int, default=1)
a.add_argument("--threads", type=int, default=1)
a.add_argument("batches", nargs="+")
o = a.parse_args()

source = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/audio/natural.ts")).read()
table = re.search(r"const WHO_ENGLISH[^{]*\{(.*?)\n\};", source, re.S).group(1)
WHO = {who: (voice, float(tone or 1)) for who, voice, tone in re.findall(r"(\w+): '(\w+)(?:\*([\d.]+))?", table)}

try:
    ptts.set_num_threads(o.threads)
except Exception:
    pass
tts = ptts.TTS(os.path.abspath(o.model), lang="none", quant="q8")
ready = set()


def said(text, voice):
    if voice not in ready:
        tts.add_voice(voice, os.path.join(o.voices, voice.capitalize() + ".safetensors"))
        ready.add(voice)
    for _ in range(o.take - 1):  # (each go moves its dice on)
        np.asarray(tts.synth(text, voice=voice))
    return np.asarray(tts.synth(text, voice=voice), dtype=np.float32)


def sized(sound, tone):
    """A smaller body (over 1) or a larger one, at the same speed: src/audio/natural.ts does it with the sound's own speed."""
    if tone == 1:
        return sound
    f = ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-af", f"rubberband=pitch={tone}:formant=shifted:pitchq=quality", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-"]
    return np.frombuffer(subprocess.run(f, input=sound.tobytes(), capture_output=True, check=True).stdout, dtype=np.float32)


def rest(seconds):
    return np.zeros(int(seconds * RATE), dtype=np.float32)


for path in o.batches:
    batch = json.load(open(path))
    voice, tone = WHO[batch["who"]]
    out = [rest(0.4)]
    for l in batch["lines"]:
        out += [sized(said(l.get("voice", l["said"]), voice), tone), rest(0.7)]
    whole = np.clip(np.concatenate(out), -1, 1)
    f = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", path[:-5] + ".wav"]
    subprocess.run(f, input=whole.astype(np.float32).tobytes(), check=True)
    print(os.path.basename(path), batch["who"], voice, tone, len(batch["lines"]), "lines", round(len(whole) / RATE), "s", flush=True)
