# Elseword · 叠言

[在线试写 · Open the page](https://yuhangchill.github.io/elseword/?v=0.3.0#scope)　 [60 秒短片 · Film](https://yuhangchill.github.io/elseword/elseword.mp4?v=0.3.0)　 [例句与研究 · Reading notes](RESEARCH.md)

> 后来我把那段录音又听了一遍，才明白自己舍不得删掉的，是<br>
> 　　他的声音<br>
> 　　他说的那句「我在听」<br>
> 　　他说完以后，等我开口的那几秒钟。

《那段录音》是 ChatGPT 为叠言写的虚构口述。作品收录 22 个例子，包含现场答问、手稿修订、诗文异读、并列描写和原创句子。点左下角署名可以看原句和出处。

## 在一个词下面继续写

打开[记者会答问](https://yuhangchill.github.io/elseword/?v=0.3.0#scope)，点 **why**，输入 `for which`。比原词宽出的部分会把后文推开。再点 **not**，输入 `never`。这个词落在另一处分叉之前，后面的 **why** 留在原位。这两个试写都是读者加的。

- 点空白处，光标落在哪里，就从哪里开始。回车或离开输入框会落字。按 Esc 可放弃还在输入的内容。已经写下的词可以拖动、接写，不能覆盖或擦掉。
- 空白处的新说法会归入最近的一组。按住 Shift 点击可另起一组。草稿里的「排齐」临时收紧行距和位置，再点一次恢复手动摆放。
- 「文本」另开一份草稿，可以用系统听写、粘贴口述或选中几个词分叉。试试 `我以为我在等[一个人|一句让我留下的话]。` 「试拆改口」和「试拆并列」会提出一个切分，确认前可以调整。
- 落字时略去连续的「呃呃」「然后然后」等气口。「原句」保留最初的口述。「叠写」可以把一条读法压合成一句。
- 在[雨刚停](https://yuhangchill.github.io/elseword/?v=0.3.0#rain)切到 3D，拖动旋转、点击分叉聚焦，再悬停看数字。「附近的词」中的十字能调整权重，点候选看放回句子里的读法。

[里斯的英文演讲](https://yuhangchill.github.io/elseword/?v=0.3.0#speed)把共同的问法放在前面。[中文译例](https://yuhangchill.github.io/elseword/?v=0.3.0#speed-zh)把「得有多快」留在分支的后面。[《醉翁亭记》](https://yuhangchill.github.io/elseword/?v=0.3.0#seasons)里，四幅景象接回同一个句尾。

## Try it in English

Click **New** and type anywhere. Press Enter, then click one word to write a second reading beneath it. The original stays on the page. Drag to place words freely. Shift-click starts a separate group. **Arrange** previews a compact layout. **Text** opens a separate draft for dictation or longer phrases.

Try [The platform](https://yuhangchill.github.io/elseword/?v=0.3.0#station) and [Only one reason?](https://yuhangchill.github.io/elseword/?v=0.3.0#scope). **Line** keeps the original transcript. **Layer** brings a reading together. In **3D**, click a fork before hovering for vector coordinates. The 3 × 4 readout shows the first 12 signed values of a 384-dimensional vector.

| Shortcut | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Original line, 2D, 3D, layering |
| F / W | Switch serif and sans serif / write on a blank page |
| Left / right arrows | Previous or next example |
| Arrow keys in the blend | Move the cross |
| Esc | Leave the current view or cancel an unfinished entry |
| Cmd or Ctrl + Z | Undo a placement. Add Shift to redo. Committing words starts a new placement history. |

## Run

Use Node 24 and npm. Run `npm ci`, `npm test`, and `npm run dev` from the repository. `ELSEWORD_STRESS=1 npm test` also tries a new reading at every word in every example, in both typefaces at 13 viewport sizes. `npm run build` emits a static site in `dist/` with relative asset URLs. Serve it over HTTP. The film is a separate [release asset](https://github.com/yuhangchill/elseword/releases/tag/v0.3.0). Put it at `public/elseword.mp4` before building or render it locally.

The page accepts typed or pasted text and operating-system dictation. It has no microphone service. The suggestions in [revision.ts](src/revision.ts) use local patterns for Mandarin, English and a limited set of French cues, with at most one automated split per pass. They can misread a clause. You can always choose the span yourself. Text already omitted by a dictation engine cannot be recovered.

## Meaning and placement

The shipped float32 index covers the examples and a small multilingual vocabulary. The [model](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2) runs mean pooling on one string at a time. Vectors are centered using the vocabulary mean and normalized. Weighted blends are normalized again. Candidates come from either a curated theme or the entire vocabulary, ranked by cosine similarity.

For each neighboring word, an inverse-distance blend of the writer's anchors sets a baseline position. Three directions of residual variation spread the candidates around those anchors. The depth of the original words is a layout convention. A score measures proximity in this vocabulary. It cannot determine what a speaker intended.

New strings can use optional browser inference. Loading it fetches public model and runtime files. Drafts, positions and input text stay in the browser. There is no account or analytics service. Use **Export** for text, JSON or PNG. Reopen JSON from **Text**.

### Build the index or film

```sh
node --experimental-strip-types scripts/encode.mjs
node --experimental-strip-types scripts/inspect.mjs
node --experimental-strip-types film/render.mjs sheet sheet.jpg
node --experimental-strip-types film/render.mjs video picture.mp4 14
python3 film/sound.py sound.wav
ffmpeg -i picture.mp4 -i sound.wav -c:v copy -af volume=-4dB -c:a aac -b:a 192k -movflags +faststart public/elseword.mp4
```

Regeneration uses the pinned quantized model in `src/model.ts`. The film needs FFmpeg with libx264, Python with NumPy and SciPy, and suitable installed sans-serif Latin and CJK fonts. Its sound is synthesized from scratch. Font metrics vary by platform. The GSAP timeline and the interactive work share the same text, projection and vector code.

## Reading

- [Mitchell and Lapata, Vector-based Models of Semantic Composition](https://aclanthology.org/P08-1028/) compares multiple composition functions.
- [McCarthy and Navigli, English Lexical Substitution Task](https://aclanthology.org/S07-1009/) puts substitution in context.
- [Reimers and Gurevych, Making Monolingual Sentence Embeddings Multilingual](https://aclanthology.org/2020.emnlp-main.365/) describes the multilingual training approach.
- Each historical text has a credit, source links, and an editorial note in [the example collection](src/pieces.ts).

