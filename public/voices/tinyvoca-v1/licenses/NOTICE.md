# TinyVoca 普通话语音包署名与许可

本说明随中文模型、文本处理程序及 ONNX Runtime Web 分发。各项材料分别适用下列许可。请保留原始文件内的署名、本目录的许可原文及上游 [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md)。

## 模型与中文文本处理程序

- [Pocket Voices / TinyVoca Mandarin Chinese](https://huggingface.co/datmt24/pocket-voices/tree/b42bb3d1bd2a88185d1d06e3476966f345a56619/onnx/zh) 由 datmt24 发布，版本为 `b42bb3d1bd2a88185d1d06e3476966f345a56619`。普通话男声 `male-1` 与女声 `female-2` 共用 `model_fp16.onnx`。[模型说明](https://huggingface.co/datmt24/pocket-voices/blob/b42bb3d1bd2a88185d1d06e3476966f345a56619/onnx/zh/README.md) 将权重列为 Apache-2.0，随附 [Apache License 2.0 原文](Apache-2.0.txt) 来自[该版本的 LICENSE](https://huggingface.co/datmt24/pocket-voices/blob/b42bb3d1bd2a88185d1d06e3476966f345a56619/LICENSE)。
- [中文前端](https://huggingface.co/datmt24/pocket-voices/tree/b42bb3d1bd2a88185d1d06e3476966f345a56619/onnx/zh/frontend) 的 `g2p.js` 和 `normalize.js` 与同一作者 [Pocket Voices 网页演示](https://huggingface.co/spaces/datmt24/tiny-voca-vi/tree/b2e93d018fb57708bb997b530414ab85629c026f/zh) 中相应文件内容相同。两个仓库的项目元数据均标注 Apache-2.0，见[模型项目](https://huggingface.co/datmt24/pocket-voices/blob/b42bb3d1bd2a88185d1d06e3476966f345a56619/README.md)和[演示项目](https://huggingface.co/spaces/datmt24/tiny-voca-vi/blob/b2e93d018fb57708bb997b530414ab85629c026f/README.md)。两份脚本未另列完整的代码授权条款。脚本所含第三方数据另见下文。
- 据发布者说明，训练语音由 OpenBMB 的 [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) 生成。本包不包含教师模型、训练语料或原始训练音频。
- 发布者建议公开发布的合成音频标注为 **AI 生成**，并提醒勿用于冒充他人、欺诈或散布虚假信息。模型说明未对生成音频授予独立的再分发许可。公开样音还需具备相应文本的使用权。

## 发音词典与变调规则

[`g2p.js`](https://huggingface.co/datmt24/pocket-voices/blob/b42bb3d1bd2a88185d1d06e3476966f345a56619/onnx/zh/frontend/g2p.js) 将 Dragon Mapper 字表和词表转为内嵌发音数据，并按中国大陆普通话习惯修订部分读音。以下来源与署名依照该脚本的说明列出。

- [Dragon Mapper v0.3.0](https://github.com/tsroten/dragonmapper/tree/v0.3.0/src/dragonmapper/data)，Copyright (c) 2014 Thomas Roten。见 [MIT 许可原文](Dragonmapper-MIT.txt)及[上游 LICENSE.txt](https://raw.githubusercontent.com/tsroten/dragonmapper/v0.3.0/LICENSE.txt)。
- [Unicode Unihan Database](https://www.unicode.org/charts/unihan.html)，Copyright © 1991-2026 Unicode, Inc. 见 [Unicode License v3 原文](Unicode-3.0.txt)及 [Unicode 官方许可](https://www.unicode.org/license.txt)。
- [CC-CEDICT](https://cc-cedict.org/wiki/) 由 CC-CEDICT contributors 共同编纂，[MDBG 发布](https://www.mdbg.net/chinese/dictionary?page=cedict)。其前身为 CEDICT，Copyright © 1997, 1998 Paul Andrew Denisowski。内嵌词典中源自 CC-CEDICT 的改编数据按 [CC BY-SA 4.0 国际版](https://creativecommons.org/licenses/by-sa/4.0/) 提供，见[许可原文](CC-BY-SA-4.0.txt)。分享该数据或后续改编时，请保留作者、来源、许可和改动说明，并按相同方式共享适用的改编成果。
- [Dragon Mapper 的词表历史](https://github.com/tsroten/dragonmapper/commit/b81a4b34b6356371a75041202685c8ef73db9df9) 可追溯至 2014 年。上游未指明采用的 CC-CEDICT 和 Unihan 数据快照。`g2p.js` 标注 CC BY-SA 4.0。为保留可能涉及的历史条款，一并附上 [CC BY-SA 3.0 Unported 原文](CC-BY-SA-3.0.txt)。其[第 4(b) 条](https://creativecommons.org/licenses/by-sa/3.0/legalcode.en)允许改编成果采用许可要素相同的后续版本。
- 普通话变调规则参考 [PaddleSpeech 的 tone_sandhi.py](https://github.com/PaddlePaddle/PaddleSpeech/blob/develop/paddlespeech/t2s/frontend/tone_sandhi.py)，Copyright (c) 2021 PaddlePaddle Authors. All Rights Reserved. 见 [Apache License 2.0](Apache-2.0.txt)。

## 繁简转换表

[`normalize.js`](https://huggingface.co/datmt24/pocket-voices/blob/b42bb3d1bd2a88185d1d06e3476966f345a56619/onnx/zh/frontend/normalize.js) 所含繁简转换表来自 [Open Chinese Convert (OpenCC)](https://github.com/BYVoid/OpenCC/tree/d2d21fda6606efb7b39bcc0225a8d2e567836651)，作者为 Carbo Kuo 及[其他贡献者](OpenCC-AUTHORS.txt)。见[上游作者名单](https://raw.githubusercontent.com/BYVoid/OpenCC/d2d21fda6606efb7b39bcc0225a8d2e567836651/AUTHORS)和 [Apache License 2.0](Apache-2.0.txt)。

TinyVoca 从 [TSCharacters.txt](https://github.com/BYVoid/OpenCC/blob/d2d21fda6606efb7b39bcc0225a8d2e567836651/data/dictionary/TSCharacters.txt) 为每个字选取首个符合输出字符集的映射，并从 [TSPhrases.txt](https://github.com/BYVoid/OpenCC/blob/d2d21fda6606efb7b39bcc0225a8d2e567836651/data/dictionary/TSPhrases.txt) 选取影响读音的词组及用于避免误转换的条目。所用 OpenCC 版本为 `d2d21fda6606efb7b39bcc0225a8d2e567836651`。

## ONNX Runtime Web 1.20.1

Copyright (c) Microsoft Corporation. All rights reserved.

本包采用 [onnxruntime-web 1.20.1](https://www.npmjs.com/package/onnxruntime-web/v/1.20.1) 的 WebAssembly 运行时，文件来自 [jsDelivr 的同版本 dist 目录](https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/)。

- `ort.wasm.min.js`
- `ort-wasm-simd-threaded.mjs`
- `ort-wasm-simd-threaded.wasm`

请随运行时保留 [MIT 许可原文](ONNX-Runtime-MIT.txt)和[第三方完整声明](ONNX-Runtime-ThirdPartyNotices.txt)。文件分别取自微软 ONNX Runtime v1.20.1 的 [LICENSE](https://github.com/microsoft/onnxruntime/blob/v1.20.1/LICENSE) 和 [ThirdPartyNotices.txt](https://github.com/microsoft/onnxruntime/blob/v1.20.1/ThirdPartyNotices.txt)。
