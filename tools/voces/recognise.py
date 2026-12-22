#!/usr/bin/env python3
"""Writes down what is said in sound files, with the time of every word. Local and free (faster-whisper).

  echo '{"lang": "es", "files": ["a.wav", "b.mp3"]}' | python recognise.py [--model small]
  python recognise.py --batches <dir>     every batch-NN.mp3 of <dir> without a batch-NN.words.json gets one

The first form prints one line of JSON for each file: {"file", "seconds", "text", "words": [{"w", "s", "e"}]}.
cut.mjs and check.mjs call it (VOCES_PYTHON says which python has the library). A long recording is listened
to in pieces cut at its pauses: over a list of loose words the recogniser skips some if it hears it whole.
VOCES_BEAM=1 is about three times faster and good enough to find where known words are (cut.mjs has the text).
"""
import glob, json, os, subprocess, sys

import numpy as np
from faster_whisper import WhisperModel

RATE = 16000


def option(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


whisper = WhisperModel(option("--model", os.environ.get("VOCES_MODEL", "small")), device="cpu", compute_type="int8", cpu_threads=int(os.environ.get("VOCES_THREADS", "2")))


def pcm(path):  # (the library's own decoder does not work everywhere)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def pieces(sound, least, most):
    """Where to cut: the middle of the longest pause between `least` and `most` seconds after the last cut."""
    frame = RATE // 50
    loud = np.sqrt((sound[: len(sound) // frame * frame].reshape(-1, frame) ** 2).mean(1))
    quiet = loud < max(0.002, np.percentile(loud, 90) * 0.03)
    at, cuts = 0, []
    while len(loud) - at > most * 50:
        best, run = None, 0
        for i in range(at + int(least * 50), at + int(most * 50) + 1):
            if i < at + int(most * 50) and quiet[i]:
                run += 1
            else:
                if run and (best is None or run > best[0]):
                    best = (run, i - run // 2)
                run = 0
        at = best[1] if best else at + int(least * 50) + int(np.argmin(loud[at + int(least * 50): at + int(most * 50)]))
        cuts.append(at * frame)
    return [0, *cuts, len(sound)]


def listen(sound, lang, least=16, most=27):
    # half a second of silence round each piece: without it the first letter of a very short one is lost
    pad, words, text = RATE // 2, [], []
    edges = pieces(sound, least, most)
    for a, b in zip(edges, edges[1:]):
        parts, _ = whisper.transcribe(np.pad(sound[a:b], pad), language=lang, beam_size=int(os.environ.get("VOCES_BEAM", "5")), word_timestamps=True, condition_on_previous_text=False)
        for p in parts:
            text.append(p.text.strip())
            for w in p.words or []:
                s, e = (min(max(t - pad / RATE, 0), (b - a) / RATE) + a / RATE for t in (w.start, w.end))
                words.append({"w": w.word.strip(), "s": round(s, 3), "e": round(e, 3)})
    return " ".join(text), words


if "--batches" in sys.argv:
    for path in sorted(glob.glob(os.path.join(option("--batches"), "batch-*.mp3"))):
        base = path[:-4]
        if os.path.exists(base + ".words.json"):
            continue
        batch = json.load(open(base + ".json"))
        loose = sum(len(l["said"].split()) for l in batch["lines"]) < 4 * len(batch["lines"])
        sound = pcm(path)
        _, words = listen(sound, batch["lang"], *((7, 14) if loose else (16, 27)))
        json.dump(words, open(base + ".words.json", "w"), ensure_ascii=False)
        print(f"{batch['batch']}: {len(sound) / RATE:.0f} s, {len(words)} words", flush=True)
else:
    job = json.load(sys.stdin)
    for path in job["files"]:
        sound = pcm(path)
        text, words = listen(sound, job["lang"])
        print(json.dumps({"file": path, "seconds": round(len(sound) / RATE, 3), "text": text, "words": words}, ensure_ascii=False), flush=True)
