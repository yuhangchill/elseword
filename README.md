# Elseword · 叠言

[在线试写 · Open the page](https://yuhangchill.github.io/elseword/)　 [60 秒短片 · Film](https://yuhangchill.github.io/elseword/elseword.mp4?v=0.2.0)　 [例句与研究 · Reading notes](RESEARCH.md)

> 后来我把那段录音又听了一遍，才明白自己舍不得删掉的，<br>
> 　　是他的声音<br>
> 　　是他说的那句「我在听」<br>
> 　　是他说完以后，等我开口的那几秒钟。

Begin a sentence. When you want to say part of it a second way, keep both. A fork can hold a verb, a qualification, or the rest of a thought.

## 试一下

点一次 **新写**，在空白处写一句话。选中其中一段，点 **在此分叉** 或按 Option / Alt + Enter。写下另一个版本，回车。已放下的文字可双击编辑。拖到哪里，就停在哪里。靠近只决定归入哪一组。按住 Shift 点空白处可另起一组。**排齐** 只在开启时生效。

也可以在 **文本** 里粘贴口述或使用系统听写。**试拆改口** 从「或者说」等提示寻找可能的分界，**试拆并列** 比较相邻分句重复的开头。确认前可以手动改方括号。比如 `我以为我在等[一个人|一句让我留下的话]。`

打开 [雨刚停](https://yuhangchill.github.io/elseword/#rain)。切到 **3D**，拖动旋转，点叉点，再打开 **附近的词**。拖十字改变权重，点候选看整句话，决定是否加入。试试 [里斯的测量问题](https://yuhangchill.github.io/elseword/#speed) 和 [约翰逊的限定词](https://yuhangchill.github.io/elseword/#scope)。点署名看出处。

## Try it in English

[Start here](https://yuhangchill.github.io/elseword/#tomorrow). Click **New** and type anywhere. Select part of the sentence and choose **Branch here**. Write another reading and press Enter. Double-click to edit, erase to remove, drag to place. Shift-click starts a separate group. **Arrange** temporarily aligns the writing.

**Text** accepts dictation or an explicit span such as `When you asked why I was still standing by the door, I wanted [to stay|to leave|you to ask me to stay].` Inspect the proposed boundaries before opening a transcript on the canvas. Pressing a reading forward in **Layer** leaves the others intact.

| Shortcut | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Original line, free placement, 3D, layering |
| F / W | Switch serif and sans serif / write on a blank page |
| Option or Alt + Enter | Write a second version of the selected span |
| Left / right arrows | Previous or next example |
| Arrow keys in the blend | Move the cross |
| Esc | Leave the current view or cancel inline editing |
| Cmd or Ctrl + Z | Undo a canvas edit. Add Shift to redo |

## Run

Use Node 24 and npm. Run `npm ci`, `npm test`, and `npm run dev` from the repository. `npm run build` emits a static site in `dist/` with relative asset URLs. Serve it over HTTP. The film is a separate [release asset](https://github.com/yuhangchill/elseword/releases/tag/v0.2.0). Put it at `public/elseword.mp4` before building or render it locally.

The page accepts typed or pasted text and operating-system dictation. It has no microphone service. The suggestions in [revision.ts](src/revision.ts) use local patterns for Mandarin and English, with at most one automated split per pass. They can misread a clause. You can always choose the span yourself. Text already omitted by a dictation engine cannot be recovered.

## Meaning and placement

The shipped float32 index covers the examples and a small multilingual vocabulary. The [model](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2) runs mean pooling on one string at a time. Vectors are centered using the vocabulary mean and normalized. Weighted blends are normalized again. Candidates come from either a curated theme or the entire vocabulary, ranked by cosine similarity.

For each neighboring word, an inverse-distance blend of the writer's anchors sets a baseline position. Three directions of residual variation spread the candidates around those anchors. The depth of the original words is a layout convention. A score measures proximity in this vocabulary. It cannot determine what a speaker intended.

New strings can use optional browser inference. Loading it fetches public model and runtime files. Drafts, positions and input text stay in the browser. There is no account or analytics service. Use **Export** for text, JSON or PNG. Reopen JSON from **Text**.

### Build the index or film

```sh
node --experimental-strip-types scripts/encode.mjs
node --experimental-strip-types scripts/inspect.mjs
node --experimental-strip-types film/render.mjs sheet sheet.jpg
node --experimental-strip-types film/render.mjs video picture.mp4 15
python3 film/sound.py sound.wav
ffmpeg -i picture.mp4 -i sound.wav -c:v copy -af volume=-4dB -c:a aac -b:a 192k -movflags +faststart public/elseword.mp4
```

Regeneration uses the pinned quantized model in `src/model.ts`. The film needs FFmpeg with libx264, Python with NumPy and SciPy, and suitable installed sans-serif Latin and CJK fonts. Its sound is synthesized from scratch. Font metrics vary by platform. The GSAP timeline and the interactive work share the same text, projection and vector code.

## Reading

- [Mitchell and Lapata, Vector-based Models of Semantic Composition](https://aclanthology.org/P08-1028/) compares multiple composition functions.
- [McCarthy and Navigli, English Lexical Substitution Task](https://aclanthology.org/S07-1009/) puts substitution in context.
- [Reimers and Gurevych, Making Monolingual Sentence Embeddings Multilingual](https://aclanthology.org/2020.emnlp-main.365/) describes the multilingual training approach.
- Each historical text has a credit, source links, and an editorial note in [the example collection](src/pieces.ts).

