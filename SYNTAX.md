# Which word does it modify?

In *a cold or rather a quiet evening*, **cold** and **quiet** are the alternatives. **Evening** is the head, the word they describe. These are two separate judgments. A writer may put an entire clause under a single word. The click remains the best record of what the writer meant to branch.

## What gets to change

1. [The input layer](src/breaths.ts) marks a small set of likely fillers. The underlying text remains available. A partial word such as *um* can still turn into *umbrella*.
2. [The split rules](src/understanding.ts) look for an explicit repair cue or a repeated opening. They keep shared text outside the fork. They run on entry, with no model round trip.
3. [A worker](src/syntax.worker.ts) receives the marked range and its local context. It can offer **one more highlight** when the user browses the fork in 3D. It cannot delete a word, change a branch or move a line. The page ignores replies for a previous revision.

The ranker is small enough to ship with the page. It does no text generation. [Clark et al. (2019)](https://aclanthology.org/W19-4828/) found that particular attention heads specialize in particular relations. They also learned a classifier across heads. A maximum from an arbitrary layer gives no general rule for attaching a modifier. This project uses supervised examples of the relation it needs. It has no comparison score against a tuned attention probe.

## Models

- [Segmentation](src/boundary.ts) starts with `Intl.Segmenter`. A logistic classifier revisits adjacent Han characters using neighboring characters, segmenter decisions and a measure-word feature. It has 131,072 hashed weights. The lowest confidence among the decisions inside and at either edge of a word sets the confidence for that word.
- [Head ranking](src/syntax.ts) scores possible heads up to eight tokens either side of a word. Each language has 65,536 hashed weights. Features include word forms, estimated parts of speech, position, direction, distances, punctuation and intervening tags. The estimated tag tables have 8,331 English entries and 6,987 Chinese entries, including suffixes. Gold tags never enter the scorer.
- Seven Universal Dependencies relation families count as modifiers here, with subtypes collapsed. They are `amod`, `advmod`, `det`, `nummod`, `nmod`, `acl` and `compound`. Scores compete in a softmax with a fixed zero logit for abstaining. Other relations and unavailable heads train that outcome.
- [Acceptance](src/resolve.ts) multiplies the winning score by both words’ boundary confidences. Thresholds are 0.75 for English and 0.70 for Chinese. This product is a selection rule. It has no probabilistic calibration. A marked phrase can contribute up to five tokens. The strongest accepted head outside it wins. A rejection leaves the authored relation intact.
- The worker runs on user drafts of up to 250 placed fragments. For an embedded fork it reads the parent text. For a flat fork it can also read the shared text on either side. Han characters select the Chinese model. Other text uses the English one. Results in other languages, mixed scripts and long-distance clauses can be poor.

## How often it speaks up

These are diagnostic results for the checked-in [quantized model](src/syntax-model.json). Each sentence comes with its original sentence boundaries. The first evaluation runs the tokenizer on the sentence text, then queries individual tokens. A prediction counts only if the **exact character spans** of both the modifier and its head match the reference relation.

| Corpus and split | Sentences | Reference relations | Predictions | Correct | Precision | Recall | Token F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| English EWT dev | 2,001 | 7,372 | 4,661 | 4,198 | 90.07% | 56.95% | 92.87% |
| English EWT test | 2,077 | 7,311 | 4,621 | 4,176 | 90.37% | 57.12% | 92.59% |
| Chinese GSDSimp dev | 500 | 4,118 | 1,644 | 1,436 | 87.35% | 34.87% | 92.57% |
| Chinese GSDSimp test | 500 | 3,765 | 1,557 | 1,367 | 87.80% | 36.31% | 92.82% |

Precision divides correct links by all links issued. Recall divides them by the reference relations, including those beyond the search radius. Token F1 measures exact token spans and includes punctuation. With reference word boundaries supplied, English test precision and recall are 92.74% and 60.32%. Chinese reaches 87.97% and 49.91%. The gap in Chinese recall is one reason to keep the click authoritative.

These figures measure single-token attachment on edited text. They do not measure speech recognition, filler removal, split detection, multiword selection or the reader’s intended meaning. Earlier prototypes were also checked against the test splits. Treat the results as engineering diagnostics. Independent spoken data and a fresh holdout would be necessary for stronger claims.

## Reproduction

Use Node 24.13.0 with ICU 77.1 to match the tokenizer used for these numbers. ICU versions can change the results. Put the `train`, `dev` and `test` CoNLL-U files from the two linked r2.18 repositories in the same directory. Keep their original filenames. [The script](scripts/syntax.mjs) checks SHA-256 digests before reading each split.

```sh
# Evaluate the distributed model on dev and test.
node --experimental-strip-types scripts/syntax.mjs /path/to/ud --evaluate

# To retrain, run without --evaluate. This replaces src/syntax-model.json.
node --experimental-strip-types scripts/syntax.mjs /path/to/ud
```

Training uses five deterministically shuffled passes over each training set with per-feature AdaGrad updates. Only the training split supplies the word and suffix statistics. The code quantizes each weight array to signed bytes using a separate scale. The distributed JSON is 602,289 bytes. Its SHA-256 is `649919342edb2c4a8a07abe6eb98ffc23c0692d7954e7bff39fb42b1e03209a6`.

## Attribution and terms

The **learned weights and tag tables** in `src/syntax-model.json`, including copies bundled with the browser and standalone builds, are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). They are provided without warranty. The data processing, tag estimates, feature hashing, training and quantization described above are changes made for Elseword. No training sentences are distributed with the model.

- [UD English EWT, r2.18](https://github.com/UniversalDependencies/UD_English-EWT/tree/r2.18) · [Source notices](https://github.com/UniversalDependencies/UD_English-EWT/blob/r2.18/README.md). Universal Dependencies English Web Treebank annotations © 2013–2021 by The Board of Trustees of The Leland Stanford Junior University. All Rights Reserved. Annotation and database rights are licensed under CC BY-SA 4.0. Contributors include Natalia Silveira, Timothy Dozat, Christopher Manning, Sebastian Schuster, Ethan Chi, John Bauer, Miriam Connor, Marie-Catherine de Marneffe, Nathan Schneider, Sam Bowman, Hanzhi Zhu and Daniel Galbraith.
- [UD Chinese GSDSimp, r2.18](https://github.com/UniversalDependencies/UD_Chinese-GSDSimp/tree/r2.18) · [Source notices](https://github.com/UniversalDependencies/UD_Chinese-GSDSimp/blob/r2.18/README.md). Peng Qi and Koichi Yasuoka. Converted from UD Chinese GSD with OpenCC and manual corrections. Its annotations are licensed under CC BY-SA 4.0.

Underlying texts retain their respective rights. The model notice applies only to those learned artifacts. It does not extend to a writer’s text or to the optional speech and semantic models.
