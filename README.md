# Elseword · 叠言

A black page for the words that compete for the same place in a sentence.

Click the page and type. Enter leaves the word there. Drag to move it, double-click to edit, or empty it to remove it. The nearest group receives a new word. Shift-click starts a separate group. **Arrange** temporarily aligns the writing. Switch it off to recover the positions you chose.

Switch to **3D** and drag to rotate. Click a fork, then **Nearby words**. The cross changes the influence of each word. Choose a suggestion to bring it into the draft. **Layer** lets you press several readings together. **Text** accepts a transcript or an explicit branch such as `I felt [warmth|longing|sorrow] for home.`

点空白处落笔，回车留下，双击再编辑。按住 Shift 点空白处另起一组。点「排齐」可以试排，关掉便恢复手摆位置。进入三维，点分叉，再选择「附近的词」。拖动十字会改变词的权重。点署名查看原文与编排说明。

## Run

Use Node 24 and npm. Run `npm ci` and `npm run dev` from the repository. `npm run build` emits a static site in `dist/` with relative asset URLs. Use HTTP, including for local previews. The Film button uses `public/elseword.mp4`, available separately from the release.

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

