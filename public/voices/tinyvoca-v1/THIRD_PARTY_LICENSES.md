# Third-party licenses

## CMU Pronouncing Dictionary (CMUdict)

Readings in `src/tiny_voca_vi/en_lexicon.txt`, `web/en_lexicon.js`, and `web/en/en_lexicon_us.js` (built from `cmudict.dict` at commit `74790861f652b15e4ac49015a90074ad62a27690`) are derived from CMUdict (https://github.com/cmusphinx/cmudict).

```
Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
   The contents of this file are deemed to be source code.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in
   the documentation and/or other materials provided with the
   distribution.

This work was supported in part by funding from the Defense Advanced
Research Projects Agency, the Office of Naval Research and the National
Science Foundation of the United States of America, and by member
companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
the contributions of many volunteers to the expansion and improvement of
this dictionary.

THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## VoxCPM2 (training audio of v0.2.3 and v0.2.4)

The v0.2.3 and v0.2.4 weights were trained on speech generated with VoxCPM2 (https://huggingface.co/openbmb/VoxCPM2), released under the Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0), which allows commercial use. No VoxCPM2 code or weights are included in this repository or in the released files. Generated clips were checked with `vinai/PhoWhisper-medium` (BSD-3-Clause) and `microsoft/wavlm-base-plus-sv`; both were used only to flag clips, and nothing from them is redistributed.

## masoris/hanja_hangul (Korean Hanja-to-Hangul table)

The Hanja-to-Hangul reading table in `src/tiny_voca_vi/frontends/ko/data/hanja.json` (and embedded in `web/ko/normalize.js`) is derived from `src/hanja.csv` of `masoris/hanja_hangul` (https://github.com/masoris/hanja_hangul, commit `481690231db672591ea54c1aba9b5b3cbb1bafd3`), authored by Masoris Karam KIM and dedicated to the public domain under Creative Commons Zero v1.0 Universal (CC0-1.0, https://creativecommons.org/publicdomain/zero/1.0/).

## OpenCC (Traditional-to-Simplified Chinese tables)

The Traditional-to-Simplified character and phrase tables embedded in `src/tiny_voca_vi/frontends/zh/normalize.py` and `web/zh/normalize.js` are derived from `data/dictionary/TSCharacters.txt` (first mapping per character whose target lies in the normalizer output alphabet) and `data/dictionary/TSPhrases.txt` (reading-changing phrase variants plus protective entries) of Open Chinese Convert (OpenCC, https://github.com/BYVoid/OpenCC, commit `d2d21fda6606efb7b39bcc0225a8d2e567836651`), licensed under the Apache License, Version 2.0 (https://www.apache.org/licenses/LICENSE-2.0; full text included in this repository's `LICENSE`).

## Korean, Japanese and Mandarin collection scripts

The collector downloads text separately. Retain each row's source URL for attribution to contributors and page history, indicate sentence extraction and normalization, and preserve the applicable attribution and share-alike terms when sharing adapted Wikimedia text.

- Wikipedia contributors, [wikimedia/wikipedia](https://huggingface.co/datasets/wikimedia/wikipedia), 20231101.ko, .ja and .zh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) per the dataset card.
- Wikisource contributors, [wikimedia/wikisource](https://huggingface.co/datasets/wikimedia/wikisource), `20231201.ko` and `20231201.zh` parquet dumps (public-domain originals with contributor edits under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
- Aozora Bunko, Natsume Sōseki, [こころ](https://www.aozora.gr.jp/cards/000148/card773.html) and [吾輩は猫である](https://www.aozora.gr.jp/cards/000148/card789.html), public-domain originals. See [Aozora guidance](https://www.aozora.gr.jp/guide/roudoku.html).

The embedded samples and number templates are original repository text (Apache-2.0).
