# Elseword · 叠言

[English](README.md)

写到一句话可以往两个方向走的地方，把两种说法都留在纸上。

[打开画布](https://yuhangchill.github.io/elseword/?v=1.2.0#chords) · [看短片](https://yuhangchill.github.io/elseword/elseword.mp4?v=1.2.0) · [看实际书写录屏](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Writing.mp4) · [看中英文输入](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Input.mp4) · [下载单文件网页](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword.html)

[![同一个开头分出两种读法。西沃德与林肯对首次就职演说末句的不同处理。](docs/chords.png)](https://yuhangchill.github.io/elseword/?v=1.2.0#chords)

1861 年，西沃德写的是古老的乐声重归和谐，林肯写的是合唱渐强。第一个例子沿用林肯的句子骨架，把[西沃德建议稿](https://www.loc.gov/exhibits/lincoln/ext/transcription13.html)中的两处措辞放在[林肯定稿](https://www.loc.gov/exhibits/lincoln/ext/transcription14.html)的对应位置上方。省略号标出节选。两份文本交叉组合得到的读法属于编排实验。

## 在分支里继续分支

按 **W**，在空白处点一下，写一句话，回车。点其中一个词，在它下面写下另一种说法。再点新写的这行字，就可以接着往下分。

[实际录屏](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Writing.mp4)从林肯的一段节选开始，之后的增写都为本次演示原创。

| 时间 | 操作 |
| --- | --- |
| 00:11 | 点 *memory*，写下 *the songs our mothers sang at dusk*。 |
| 00:18 | 点 *songs*，写下 *old melodies*。 |
| 00:21 | 点 *melodies*，写下 *hymns*。两种读法共用 *old*。 |
| 00:24 | 回到 *mothers*，补进长定语从句。留意 *sang at dusk* 一直没动。 |
| 00:39 | 点**排齐**，再点**手写位置**。 |
| 00:43 | 经过排齐的平面进入 **3D**。回到 **2D**，再试试 **Layer**。 |

只要窗口和字体不变，先落笔的字就留在原位。新写的字从点中的词附近找空行。空间不够时，它会沿自己的左边缘折行，试试另一侧，或把放不下的内容交给单独的文本框。你仍然可以主动拖动词组。

按 **A** 就能停在进入三维之前的那张平面上。再按一次，回到手写位置。在预览里点一个词开始写，画面会带着你点中的那个词回到原稿。

**文本**会打开一份单独的副本，可以粘贴或听写。选中要分叉的词组，或试着输入 `我以为自己在等[一列火车|一个拦住我、不让我上车的人]。` 文本格式最多支持三处平级分叉。嵌套分支请直接在画布上写。JSON 保留位置和从属关系，纯文本列出不同读法，PNG 保存当前画面。

## 说到一半，换了个说法

在空白处粘贴下面这句，按回车。

> It was, um, um, a cold or rather a quiet evening by the river.

两次停顿变灰，逐字收回。*cold* 和 *quiet* 都保留，共用后面的 *evening by the river*。在 **3D** 里悬停在分支上，本机模型还能把它们修饰的 *evening* 一起点亮。切到 **Line**，可以回看原话。[输入实录](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword-Input.mp4)里还有一句中文，三种说法共用开头的“我想”。

设置里的**去掉气口**和**改口时自动分叉**可以分别开关。清理只认有限的几类口头停顿和重复，也会保护引号里的文字。拿不准的口误就保留。遇到“或者说”等明确的改口或某些重复开头时，落笔时会自动分叉。想自己决定如何切分，可以在**文本**里处理。自动生成的分支带一点[可复现的偏移](RESEARCH.md#where-does-the-next-line-land)，手动分支仍以你点的词为准。

## 读这页文字

- **Line** 留下原句。去除重复的语气词以后，仍能回看输入时的文字。
- **2D** 用来写。拖动已写好的文字来移动它。点某个词就在这一次出现的位置另写一种说法。按住 Shift 点按可另起一组。Esc 取消尚未落笔的内容。
- **3D** 用来读。悬停时，分支和它修饰的词一起亮起。双击分叉展开空间，拖动十字改变各读法的权重。在展开的分叉内悬停可以看到十二个带正负号的向量坐标。按 Esc 回到整句话。
- **Layer** 把分支收拢成一个读法。滑块以完整字符为单位显隐。点**下一种读法**切换组合。

移到 **ⓘ** 上展开短片、新建、字体和设置。点图标可读简要说明。界面语言和近邻词的语言分开设置，后者可以选英文、中英或全部可用语言。坐标轴滑块只改变显示比例，保留原来的权重和得分。

点标题可浏览 26 段文字。可以从[达尔文的两个结尾](https://yuhangchill.github.io/elseword/#forms)、[只差一个 *sole* 的回答](https://yuhangchill.github.io/elseword/#scope)、[接触印样](https://yuhangchill.github.io/elseword/#negative)或[会议记录](https://yuhangchill.github.io/elseword/#minutes)开始。原先写的[那段录音](https://yuhangchill.github.io/elseword/#voice)也还在。点署名查看出处。

| 快捷键 | 操作 |
| --- | --- |
| 1 / 2 / 3 / 4 | 原句 / 二维 / 三维 / 叠合 |
| A | 在二维草稿上切换排齐预览和手写位置 |
| Option 或 Alt + Enter | 启用本机听写后开始或停止录音 |
| F / W | 切换字体 / 新建空白页 |
| 左右方向键 | 上一段或下一段 |
| 分叉展开后的方向键 | 移动混合点 |
| Esc | 取消输入或退回上一级 |
| Cmd 或 Ctrl + Z | 撤销摆放。加 Shift 重做。已落笔的文字保留。 |

## 句子为什么会转起来

先量出文字在纸面上的位置，才让它弯起来。每个词的横向位置决定它在浅圆柱上的转角。正弦与余弦给出高度和深度，幅度较小的二次谐波改变弧度。每条分支再按 `sin(πu)` 拱起，其中 `u` 从起点的 0 走到终点的 1。两端重新接回原句。长句折行以后，弧度会减小。

展开分叉时，每种说法的序号同时决定它的高度和绕中心的角度。这样排出的螺旋让相机转动时的目标仍然容易辨认。螺距和半径是排版选择。角落的参数显示偏航角、俯仰角和缩放比例。两种形状都不代表对思维过程的测量。

语义计算从[多语言 MiniLM](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2)得到 384 维向量，再做中心化和归一化。拖动十字会改变按距离倒数计算的权重。把加权和归一化后，按余弦相似度查找候选词。候选词的位置综合了各读法的锚点，以及与读法差向量正交的三个变化方向。默认显示比例为 72%。详见[空间计算](src/space.ts)和[例句依据](RESEARCH.md)。

## 在本地运行

键入、粘贴、清理气口、分叉和[修饰关系高亮](SYNTAX.md)都不依赖云端推理。小型句法模型在独立的浏览器线程里运行。晚到的判断只能改变高亮，不能重新摆放文字。

通过**设置 → 本机听写**选择英文或中文。等模型加载好，在二维画布上点麦克风，说完一句再点停止，每段最多 26 秒。核对转写结果，按回车落笔。识别器有时会略去重复、改变标点或输出繁体。**Line** 保留识别器给出的文字。关闭本机听写会卸载语音线程。

本机听写默认关闭。第一次使用会下载约 80 MB 的 [Whisper Base](https://huggingface.co/Xenova/whisper-base) 和额外的运行库。音频只在本机内存里处理。麦克风取决于浏览器许可和页面环境。本地文件无法申请权限时，可以试试 HTTPS 网页。系统听写的隐私行为由操作系统决定。

单文件网页包含短片、句法模型和 2,730 条预先计算好的向量，其中有 1,961 条候选表达。比较新写的词时，可能需要另行下载多语言模型。这些可选功能都在浏览器取得公共文件后在本机运算。导出 JSON 可以保存一份可携带的副本。

使用 Node 24 和 npm。完整压力测试会在不同屏幕和字体下，逐个点过例句里的词并尝试新增读法。

```sh
npm ci
npm test
ELSEWORD_STRESS=1 npm test
npm run dev
npm run build
```

### 重建词表与短片

仓库已包含索引。重新生成时，可以使用 [model.ts](src/model.ts) 固定的模型版本，也可把本地模型目录作为参数传给编码器。制作短片需要带 libx264 的 FFmpeg、Python、NumPy、SciPy 和覆盖所用语言的字体。构建包含短片的站点之前，请把[已渲染的短片](https://github.com/yuhangchill/elseword/releases/download/v1.2.0/Elseword.mp4)下载到 `public/elseword.mp4`，或自行渲染。

```sh
node --experimental-strip-types scripts/encode.mjs
node --experimental-strip-types scripts/inspect.mjs
node --experimental-strip-types film/render.mjs sheet sheet.jpg
node --experimental-strip-types film/render.mjs video picture.mp4 14
python3 film/sound.py sound.wav
ffmpeg -i picture.mp4 -i sound.wav -c:v copy -af volume=-4dB -c:a aac -b:a 192k -movflags +faststart public/elseword.mp4
```

短片就位并完成 `npm run build` 后，可以生成并检查单文件网页。

```sh
node scripts/standalone.mjs
node scripts/checkBundle.mjs
```

[版本 1.1](https://github.com/yuhangchill/elseword/releases/tag/v1.1.0) 保留了由同一行的后文略微让位的实验。[版本 1.0](https://github.com/yuhangchill/elseword/releases/tag/v1.0.0) 保存了最初实现位置固定的版本。
