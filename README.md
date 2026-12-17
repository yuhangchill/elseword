# Elseword

[中文](README.zh-CN.md)

Write to the point where a sentence could go two ways. Keep both endings on the page.

[Open the canvas](https://yuhangchill.github.io/elseword/?v=1.2.0#chords) · [Watch the film](https://yuhangchill.github.io/elseword/elseword.mp4?v=1.2.0) · [Watch a writing session](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Writing.mp4) · [Watch the input study](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Input.mp4) · [Download the standalone page](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword.html)

[![A shared opening splits into two readings of the last sentence of the First Inaugural Address.](docs/chords.png)](https://yuhangchill.github.io/elseword/?v=1.2.0#chords)

In 1861, William H. Seward imagined old music returning to harmony. Abraham Lincoln heard a chorus growing louder. The opening example keeps Lincoln’s frame and puts two phrases from [Seward’s proposal](https://www.loc.gov/exhibits/lincoln/ext/transcription13.html) above corresponding phrases from [Lincoln’s address](https://www.loc.gov/exhibits/lincoln/ext/transcription14.html). Ellipses mark omissions. Crossed readings are editorial experiments.

## Write inside a branch

Press **W**, click the page and type a sentence. Press Enter. Click a word to write another reading under it. You can do this on a branch you just wrote.

The [screen recording](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Writing.mp4) starts with an abridged passage from Lincoln. All additions are original to the demonstration.

| Time | Action |
| --- | --- |
| 00:11 | Click *memory* and write *the songs our mothers sang at dusk*. |
| 00:18 | Click *songs* and write *old melodies*. |
| 00:21 | Click *melodies* and write *hymns*. The word *old* is shared. |
| 00:24 | Go back to *mothers* and add a long relative clause. Watch *sang at dusk* stay in place. |
| 00:39 | Try **Arrange** and return to **As written**. |
| 00:43 | Enter **3D** through the arranged page. Return to **2D**, then try **Layer**. |

At a fixed window size and typeface, earlier writing keeps its place. The new line searches for room near the word you clicked. If necessary, it wraps from its own left edge, tries the other side or offers the text in a separate buffer. You can still drag a phrase yourself.

Press **A** to stay at the flat composition you see on the way into 3D. Press **A** again to return. Start writing in the preview and the page returns to your placements, keeping the word you chose.

**Text** opens a separate copy for pasting or dictation. Select a constituent to branch it, or use `I thought I was waiting for [a train|someone to stop me from getting on it].` The text format accepts up to three flat groups. Write nested readings directly on the canvas. JSON preserves those relationships and positions. Plain text lists the resulting readings. PNG captures the view.

## When a speaker changes course

Try pasting this into a blank spot and pressing Enter.

> It was, um, um, a cold or rather a quiet evening by the river.

The pauses turn gray and recede one character at a time. *Cold* and *quiet* share *evening by the river*. In **3D**, hover over the fork. An on-device model can also light up *evening*. Switch to **Line** to recover the original words. The [input recording](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Input.mp4) shows a second example with three restarts.

In **Settings**, *Trim fillers* and *Branch on restarts* work independently. Cleanup recognizes a narrow set of patterns and protects quoted words. The page keeps possible mistakes that could carry meaning. Strong cues such as *or rather* and some repeated openings can split a line on entry. Suggestions in **Text** give you more control. Automatic readings start with a small, repeatable [offset](RESEARCH.md#where-does-the-next-line-land). A click keeps its own anchor.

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
| A | Toggle Arrange on a page you have written in 2D |
| Option or Alt + Enter | Start or stop on-device dictation when enabled |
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

Typing, pasting, cleanup, branching and [modifier highlighting](SYNTAX.md) work without a cloud inference API. The small syntax model runs in a separate worker. A late prediction can change a highlight. It has no say in where the text lands.

For voice, choose **Settings → On-device dictation → English** or **Chinese**. Wait for the model to load, then use the microphone in 2D. Stop after a phrase, up to 26 seconds. Check the transcript before pressing Enter to place it. Recognition can omit repetitions or change punctuation. **Line** preserves the text the recognizer returned. Turn dictation off to unload the speech worker.

Built-in dictation is off by default. Its first use downloads [Whisper Base](https://huggingface.co/Xenova/whisper-base) (about 80 MB) plus the runtime. Audio stays in memory on the device. Microphone access depends on browser permission and a supported secure context. Try the HTTPS demo if a local file cannot request access. System dictation follows the privacy settings of your operating system.

The standalone page includes the film, the syntax model and a precomputed index of 2,730 strings, including 1,961 candidate expressions. New semantic comparisons may need the separate multilingual model. These optional features download public files and run inference on your device. Export JSON to keep a portable copy.

Use Node 24 and npm. The extended test run tries a new reading at every word in the examples across screen sizes and typefaces.

```sh
npm ci
npm test
ELSEWORD_STRESS=1 npm test
npm run dev
npm run build
```

### Rebuild the vocabulary and film

The index is checked in. Regeneration uses the pinned model in [model.ts](src/model.ts) or a model directory passed to the encoder. The film requires FFmpeg with libx264, Python, NumPy, SciPy and fonts that cover the example languages. Download the [rendered film](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword.mp4) to `public/elseword.mp4` or render it before building a site with local film playback.

```sh
node --experimental-strip-types scripts/encode.mjs
node --experimental-strip-types scripts/inspect.mjs
node --experimental-strip-types film/render.mjs sheet sheet.jpg
node --experimental-strip-types film/render.mjs video picture.mp4 14
python3 film/sound.py sound.wav
ffmpeg -i picture.mp4 -i sound.wav -c:v copy -af volume=-4dB -c:a aac -b:a 192k -movflags +faststart public/elseword.mp4
```

To build the standalone HTML after the film is in place, run the following checks after `npm run build`.

```sh
node scripts/standalone.mjs
node scripts/checkBundle.mjs
```

[Version 1.1](https://github.com/yuhangchill/elseword/releases/tag/v1.1.0) preserves the earlier experiment in giving a longer reading room on its own line. [Version 1.0](https://github.com/yuhangchill/elseword/releases/tag/v1.0.0) preserves the original fixed-placement milestone.
