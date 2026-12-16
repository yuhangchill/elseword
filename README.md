# Elseword

[中文](README.zh-CN.md)

Write to the point where a sentence could go two ways. Keep both endings on the page.

[Open the canvas](https://yuhangchill.github.io/elseword/?v=1.1.0#chords) · [Watch the film](https://yuhangchill.github.io/elseword/elseword.mp4?v=1.1.0) · [Watch a writing session](https://github.com/yuhangchill/elseword/releases/download/v1.1.0/Elseword-Live.mp4) · [Download the standalone page](https://github.com/yuhangchill/elseword/releases/download/v1.1.0/Elseword.html)

[![A shared opening splits into two readings of the last sentence of the First Inaugural Address.](docs/chords.png)](https://yuhangchill.github.io/elseword/?v=1.1.0#chords)

In 1861, William H. Seward imagined old music returning to harmony. Abraham Lincoln heard a chorus growing louder. The opening example keeps Lincoln’s frame and puts two phrases from [Seward’s proposal](https://www.loc.gov/exhibits/lincoln/ext/transcription13.html) above corresponding phrases from [Lincoln’s address](https://www.loc.gov/exhibits/lincoln/ext/transcription14.html). Ellipses mark omissions. Crossed readings are editorial experiments.

## Write inside a branch

Press **W**, click the page and type a sentence. Press Enter. Click a word to write another reading under it. You can do this on a branch you just wrote.

The [screen recording](https://github.com/yuhangchill/elseword/releases/download/v1.1.0/Elseword-Live.mp4) starts with an abridged passage from Lincoln. All additions are original to the demonstration.

| Time | Action |
| --- | --- |
| 00:13 | Click *memory* and write *the songs our mothers sang at dusk*. |
| 00:20 | Click *songs* and write *old melodies*. |
| 00:24 | Click *melodies* and write *hymns*. The word *old* is shared. |
| 00:26 | Go back to *mothers* and add a relative clause. Only *sang at dusk* makes room. |
| 00:43 | Press the two revisions into one reading with **Layer**. Return to **2D** to recover the positions. |

A short alternative can move the rest of its line by the additional width it needs, up to 5.5 em. Longer writing wraps from its own left edge. A manually placed group stays independent. **Arrange** previews a compact layout. Switch it off to return to your placements. Moving or writing while arranged adopts the preview.

**Text** opens a separate copy for pasting or dictation. Select a constituent to branch it, or use `I thought I was waiting for [a train|someone to stop me from getting on it].` The text format accepts up to three flat groups. Write nested readings directly on the canvas. JSON preserves those relationships and positions. Plain text lists the resulting readings. PNG captures the view.

## Read the page

- **Line** keeps the original transcript. Repeated fillers can be removed from a reading while the original remains available.
- **2D** is for writing. Drag committed words to move them. Clicking a word adds a reading at that occurrence. Shift-click starts another group. Esc cancels unfinished input.
- **3D** is for browsing. Hover to highlight a fork and the words it modifies. Double-click the fork to open it. Drag the cross to change the blend. Hover inside the open fork to see twelve signed vector coordinates. Esc returns to the whole sentence.
- **Layer** brings a reading together. The slider removes or restores whole characters. **Next reading** cycles through combinations.

Hover over **ⓘ** to reveal Film, New, type and Settings. Click the icon for a short guide. The interface language and nearby vocabulary are independent. Choose English, English and Chinese, or all available languages. The axis slider changes the display scale. The relative weights and scores stay fixed.

Click the title to browse 26 pieces. Try [Darwin’s two endings](https://yuhangchill.github.io/elseword/#forms), [a question about the word *sole*](https://yuhangchill.github.io/elseword/#scope), [a photograph](https://yuhangchill.github.io/elseword/#negative) or [an amendment to the minutes](https://yuhangchill.github.io/elseword/#minutes). The earlier original [The recording](https://yuhangchill.github.io/elseword/#voice) remains available. Click the credit to read a source note.

| Keys | Action |
| --- | --- |
| 1 / 2 / 3 / 4 | Line / 2D / 3D / Layer |
| F / W | Switch typeface / start a blank page |
| Left / right | Previous or next piece |
| Arrow keys inside an open fork | Move the blend point |
| Esc | Cancel input or step back |
| Cmd or Ctrl + Z | Undo a placement. Add Shift to redo. Committed text stays on the page. |

## Why the sentence turns

The page is measured before it bends. Each word’s horizontal position sets its phase on a shallow cylinder. Sine and cosine move the word in height and depth. A smaller second harmonic changes the curvature. Each branch also arches away from the page by a factor of `sin(πu)`, where `u` runs from its first to last position. The ends meet the sentence again. Long, wrapped lines use less curvature.

Inside an open fork, a reading’s index determines its height and angle around the center. This helix keeps targets legible as the camera turns. Its pitch and radius are design decisions. The camera readout gives yaw, pitch and scale. Neither shape measures a writer’s thoughts.

Semantic calculations begin with [multilingual MiniLM](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2). The 384-dimensional vectors are centered and normalized. Moving the cross changes an inverse-distance weighting. Candidates are ranked by cosine similarity to the normalized mixture. Their positions combine the reading anchors with three directions of variation orthogonal to the differences between readings. The display starts at 72% scale. See [the geometry](src/space.ts) and [the evidence behind the examples](RESEARCH.md).

## Local use

The page accepts typing, pasting and operating-system dictation. It does not record audio. Filler cleanup and revision suggestions use local rules. The included index covers 2,730 strings, including the examples and a vocabulary of 1,961 candidates. A new phrase may require the optional model download. The browser fetches model files and runs inference locally. The text stays in the browser. Export JSON to keep a portable copy.

Use Node 24 and npm. The extended test run tries a new reading at every word in the examples across screen sizes and typefaces.

```sh
npm ci
npm test
ELSEWORD_STRESS=1 npm test
npm run dev
npm run build
```

### Rebuild the vocabulary and film

The index is checked in. Regeneration uses the pinned model in [model.ts](src/model.ts) or a model directory passed to the encoder. The film requires FFmpeg with libx264, Python, NumPy, SciPy and fonts that cover the example languages. Download the [rendered film](https://github.com/yuhangchill/elseword/releases/download/v1.1.0/Elseword.mp4) to `public/elseword.mp4` or render it before building a site with local film playback.

```sh
node --experimental-strip-types scripts/encode.mjs
node --experimental-strip-types scripts/inspect.mjs
node --experimental-strip-types film/render.mjs sheet sheet.jpg
node --experimental-strip-types film/render.mjs video picture.mp4 14
python3 film/sound.py sound.wav
ffmpeg -i picture.mp4 -i sound.wav -c:v copy -af volume=-4dB -c:a aac -b:a 192k -movflags +faststart public/elseword.mp4
```

[Version 1.0](https://github.com/yuhangchill/elseword/releases/tag/v1.0.0) preserves the original fixed-placement milestone.
