# The natural voice: credits and licences

The files of this folder are not part of the game's own work. They let a device read aloud by itself, without a
connection. The game is free, for one family, without advertisements or sales.

- **The model** (`model-*.bin`, `tokenizer.*.json`, `config.*.json`): `phonon-40m-multilingual`, by Gradium
  (https://huggingface.co/gradium/phonon-40m-multilingual), 8-bit weights, cut in three parts and otherwise unchanged.
  Built on Pocket TTS and the Mimi codec, by Kyutai. Licence: Creative Commons Attribution-NonCommercial 4.0
  International (CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/): it may be shared with this credit, and
  not used to make money.
- **The voices** (`voice-*.bin`): `gradium/phonon-voices` (https://huggingface.co/gradium/phonon-voices), by Gradium.
  Licence: Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0).
- **The program** (`phonon.*.js`, `worker.*.js`, `*.wasm`): the package `phonon-tts` 0.10.0, by Gradium
  (https://github.com/gradium-ai/xn-ptts). Licence: MIT or Apache-2.0, as preferred. Changed: the two scripts are
  bundled without the parts the game does not use. The licences of what it is made of are in
  `THIRD_PARTY_LICENSES.md`. The text of the MIT licence:

Permission is hereby granted, free of charge, to any
person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the
Software without restriction, including without
limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software
is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice
shall be included in all copies or substantial portions
of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF
ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT
SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR
IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.
