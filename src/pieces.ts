import type {Placed} from './plane.ts'
export type Pair=[string,string]
export type Piece={
  board?:Placed[],selection?:number[],sourceId?:string,id:string,title:Pair,author:string,type:Pair,script:string,
  line:string,note:Pair,links?:[string,string][],shelf:string,focus?:number,relations?:string[][],themes?:string[]
}
const hong:Pair=['洪迈 ·《容斋续笔》卷八〈诗词改字〉','https://www.shidianguji.com/zh/book/SBCK363/chapter/1j74185td56bc_486']
const written:Pair=['Original example · Fictional speaker','原创口述示例 · 虚构讲述者']
const riess:Pair=['Nobel Prize · My Path to the Accelerating Universe · p. 4','https://www.nobelprize.org/uploads/2018/06/riess_lecture.pdf#page=2']
export const translatedRate:Piece={
  id:'speed-zh',title:['The rate of change · Translation','膨胀得有多快 · 中译'],author:'Adam G. Riess',type:['Chinese adaptation by Elseword','叠言中译示例'],
  line:'读到宇宙膨胀、引力和宇宙学那两章时，我就知道自己想研究什么了：测量宇宙膨胀得有多快，或者更确切地说，它的膨胀速度减慢得有多快。',
  script:'读到宇宙膨胀、引力和宇宙学那两章时，我就知道自己想研究什么了：测量[宇宙膨胀|它的膨胀速度减慢]得有多快。',focus:1,shelf:'rate',
  note:['An editorial Chinese rendering of the passage. The repeated question now follows both readings.','这是演讲节译。英文中的共同部分在分支前，换成中文，问的都是「得有多快」，所以把它接回两种说法后面。'],links:[riess]
}
export const pieces:Piece[]=[
  {
    id:'chords',title:['The mystic chords','记忆的和弦'],author:'W. H. Seward / A. Lincoln',
    type:['First inaugural · 1861 · Two texts aligned','首次就职演说 · 1861 · 两份文字对读'],
    line:'The mystic chords of memory … will yet swell the chorus of the Union, when again touched … by the better angels of our nature.',
    script:'The mystic chords of memory … will yet [again harmonize in their ancient music|swell the chorus of the Union], when [breathed upon by the guardian angel of the nation|again touched … by the better angels of our nature].',
    focus:1,shelf:'chorus',themes:['chorus','angels'],relations:[['chords','memory','will'],['chords','when']],
    note:['Seward heard old music returning. Lincoln heard a chorus growing louder. Line gives an abridged passage from Lincoln. The canvas keeps his opening and places two phrases from Seward’s proposed ending above Lincoln’s. Other combinations are editorial readings. Ellipses mark omissions.','西沃德听见古老的乐声重新和谐，林肯听见合唱渐强。「原句」是林肯定稿节选。画布保留他的开头，上行两处分支取自西沃德建议的结尾，下行取自林肯。交叉读法是编排实验，省略处用 … 标出。'],
    links:[['Library of Congress · Seward’s changes','https://www.loc.gov/exhibits/lincoln/ext/transcription13.html'],['Library of Congress · Lincoln’s closing paragraph','https://www.loc.gov/exhibits/lincoln/ext/transcription14.html']]
  },
  {
    id:'forms',title:['Still evolving','仍在演化'],author:'Charles Darwin',
    type:['Sketch of 1842 and first edition of 1859','1842 年手稿与 1859 年初版'],
    line:'There is grandeur in this view of life … from so simple a beginning endless forms … have been, and are being, evolved.',
    script:'There is [a simple grandeur in the view|grandeur in this view] of life … from so simple [an origin …|a beginning] endless forms … [have been|have been, and are being,] evolved.',
    focus:1,shelf:'evolution',relations:[['life'],['simple','forms'],['forms','evolved']],
    note:['Read the last fork aloud. In the sketch, evolution ends in the past tense of the sentence. In the printed book a second verb interrupts it and carries the process into the present. Each upper line is from the sketch, each lower line from the first edition. The ellipses are editorial.','把最后一处分叉读出声。手稿说演化已经发生，初版在句子快要结束时插入「而且仍在发生」。每处上行取自早期手稿，下行取自初版，省略号标出节选。'],
    links:[['Darwin Online · 1842 sketch, published in 1909','https://darwin-online.org.uk/converted/published/1909_Foundations_F1555.html'],['Darwin Online · The Origin, p. 490, compare editions','https://darwin-online.org.uk/Variorum/1859/1859-490-c-1860.html']]
  },
  {
    id:'negative',title:['The contact sheet','接触印样'],author:'Elseword',type:written,
    line:'On the contact sheet there are twelve pictures of my father crossing the road in front of our house, and for years I kept the last one, in which he has almost reached the other side, because I thought it was the only one in focus, or perhaps because in the eleven others he is looking straight at me, waiting for me to put the camera down and take his hand.',
    script:'On the contact sheet there are twelve pictures of my father crossing the road in front of our house, and for years I kept the last one, in which he has almost reached the other side, because [I thought it was the only one in focus|in the eleven others he is looking straight at me, waiting for me to put the camera down and take his hand].',
    focus:1,shelf:'photograph',relations:[['kept','because']],
    note:['The photograph stays the same. The second explanation changes who was looking at whom. Both readings answer the same “because.”','照片没有换，换的是当初留下它的理由。一张是我在看父亲，另十一张是父亲在看我。两种说法都接在 because 后。']
  },
  {
    id:'minutes',title:['For the record','会议记录'],author:'Elseword',type:written,
    line:'When the clerk read back the minutes of the last meeting, the woman who had stood up at the very end, after the folding chairs were stacked against the wall and the microphone had been switched off, asked that the record show that the town had agreed to leave the bridge standing, or rather that the town had agreed to wait until the children who used it every morning had been asked how they would get to school without it.',
    script:'When the clerk read back the minutes of the last meeting, the woman who had stood up at the very end, after the folding chairs were stacked against the wall and the microphone had been switched off, asked that the record show that the town had agreed to [leave the bridge standing|wait until the children who used it every morning had been asked how they would get to school without it].',
    focus:1,shelf:'testimony',relations:[['town','agreed','record']],
    note:['A long introduction leads to a small correction in the minutes. Did the vote save the bridge, or give the children time to speak?','开头铺了很久，意见只在「同意」之后分开。那次表决保住了桥，还是给孩子们留了开口的时间？']
  },
  {
    id:'voice',title:['The recording','那段录音'],author:'Elseword',type:written,
    line:'后来我把那段录音又听了一遍，才明白自己舍不得删掉的，呃，呃，是他的声音，是他说的那句「我在听」，或者更准确地说，是他说完以后，等我开口的那几秒钟。',
    script:'后来我把那段录音又听了一遍，才明白自己舍不得删掉的，是[他的声音|他说的那句「我在听」|他说完以后，等我开口的那几秒钟]。',focus:2,shelf:'listening',
    note:['The speaker listens again. First it is his voice, then the specific words “I’m listening,” then the time he left for a reply. Each attempt shifts what is worth keeping. Open Line to see the pauses in the transcript.','同一段录音，先舍不得声音，再舍不得一句话，最后连那几秒没有声音的地方也想留下。点「原句」可以看见中间的停顿，再单独拿掉两个「呃」。']
  },
  {
    id:'speed',title:['The rate of change','膨胀得有多快'],author:'Adam G. Riess',type:['Nobel lecture · 2011 · English excerpt','诺贝尔物理学奖演讲 · 2011 · 英语原文节选'],
    line:'… what I wanted to work on: measuring the rate at which the universe expanded, or rather, the rate at which the expansion was decelerating.',
    script:'… what I wanted to work on: measuring the rate at which the [universe expanded|expansion was decelerating].',focus:1,shelf:'expansion',relations:[['measuring','rate']],
    note:['Riess is recalling what he expected to measure as a student. After “or rather,” the quantity changes. A speed becomes a change in speed. The repeated frame has a single place on the canvas.','里斯回忆学生时代想研究什么。说到 or rather，他把要测的量从膨胀速度改成了速度的变化。二维里，重复的 the rate at which the 只出现一次。'],
    links:[riess]
  },
  {
    id:'scope',title:['Only one reason?','唯一的原因？'],author:'Lyndon B. Johnson',type:['Press Q&A · 13 March 1965','记者会答问 · 1965 年 3 月 13 日'],
    line:'That is not the reason, though, or rather, that is not the sole reason why I should be interested in what they are doing.',
    script:'That is not [the reason|the sole reason] why I should be interested in what they are doing.',focus:1,shelf:'reason',relations:[['not','why']],
    note:['Asked about a visit to Job Corps camps, Johnson begins by ruling out a reason, then limits that denial with “sole.” The transcript records the restart. In 2D the shared opening is printed once.','约翰逊回答去工作团营地访问的原因。先说「这不是原因」，重说时加了 sole，改成「这不是唯一的原因」。两种判断后面接的是同一个从句。二维把重说的开头合写一次。'],
    links:[['The American Presidency Project · The President’s News Conference','https://www.presidency.ucsb.edu/documents/the-presidents-news-conference-1028#:~:text=the%20sole%20reason']]
  },
  {
    id:'painter',title:['The portrait','画中人'],author:'Patrick Modiano',type:['Nobel lecture · 2014 · French excerpt','诺贝尔文学奖演讲 · 2014 · 法语原文节选'],
    line:'Il les a peints … Il leur a donné ainsi – ou plutôt il a dévoilé – toute la grâce et la noblesse qui étaient en eux …',
    script:'Il les a peints … Il [leur a donné ainsi|a dévoilé] toute la grâce et la noblesse qui étaient en eux …',focus:1,shelf:'portrait',
    note:['Modiano is talking about Modigliani. If the painter gave his sitters grace, it came from him. If he revealed it, it was theirs all along. The restart belongs to the original French.','莫迪亚诺说的是画家莫迪利亚尼。说「赋予」，优雅似乎来自画家。改成「揭示」，优雅本来就在被画的人身上。两种说法共用后面完整的宾语和定语从句。'],
    links:[['Le Monde · Discours de réception du prix Nobel · 7 décembre 2014','https://www.lemonde.fr/prix-nobel/article/2014/12/07/verbatim-le-discours-de-reception-du-prix-nobel-de-patrick-modiano_4536162_1772031.html#:~:text=Il%20leur%20a%20donn%C3%A9%20ainsi'],['Nobel Prize · Patrick Modiano','https://www.nobelprize.org/prizes/literature/2014/modiano/lecture/']]
  },
  {
    id:'seasons',title:['The four seasons','醉翁亭记'],author:'欧阳修',type:['Parallel descriptions · Zuiweng Pavilion','并列描写 ·《醉翁亭记》'],
    line:'若夫日出而林霏开，云归而岩穴暝，晦明变化者，山间之朝暮也。野芳发而幽香，佳木秀而繁阴，风霜高洁，水落而石出者，山间之四时也。朝而往，暮而归，四时之景不同，而乐亦无穷也。',
    script:'若夫日出而林霏开，云归而岩穴暝，晦明变化者，山间之朝暮也。[野芳发而幽香|佳木秀而繁阴|风霜高洁|水落而石出]者，山间之四时也。朝而往，暮而归，四时之景不同，而乐亦无穷也。',shelf:'seasons',
    note:['The day turns from morning to evening. The next four clauses describe the seasons. After each image the eye returns to the same ending. The original passage keeps all four.','先有一天的明暗，才有一年的四季。四幅景象各占一行，到「者，山间之四时也」合回原文。采用「水落」一读，别本作「水清」。换行和分组为演示所加。'],
    links:[['《醉翁亭记》· 水落而石出','https://zh.wikisource.org/zh-hans/醉翁亭記'],['《歐陽修集》卷三十九 · 水清而石出','https://zh.wikisource.org/zh-hant/歐陽修集/卷039']]
  },
  {
    id:'window',title:['The kitchen window','厨房那扇窗'],author:'Elseword',type:written,
    line:'搬走以后，我常常在回家的车上看那扇亮着的窗，想知道里面的人是不是也把饭桌摆在窗边，或者更准确地说，是不是也会在听见楼下的车门关上以后，把刚端走的那副碗筷再摆回去。',
    script:'搬走以后，我常常在回家的车上看那扇亮着的窗，想知道里面的人是不是也[把饭桌摆在窗边|会在听见楼下的车门关上以后，把刚端走的那副碗筷再摆回去]。',shelf:'domestic',focus:1,
    note:['At first the question seems to be about the position of the table. In the longer reading someone is expected home.','前一种问法只说到饭桌的位置。继续往下想，才发现自己想问的是，那张桌边还有没有人在等。']
  },
  {
    id:'flute',title:['One sound','前赤壁赋'],author:'苏轼',type:['Parallel similes · Rhapsody on the Red Cliffs','并存的譬喻 ·《前赤壁赋》'],
    line:'客有吹洞箫者，倚歌而和之。其声呜呜然，如怨如慕、如泣如诉，余音袅袅，不绝如缕。',
    script:'客有吹洞箫者，倚歌而和之。其声呜呜然，如[怨|慕|泣|诉]，余音袅袅，不绝如缕。',shelf:'flute',
    note:['A guest accompanies the song on a flute. Four similes occupy one place between the sound and its aftertone. They coexist in the source. Reading a single one in isolation is an experiment here.','箫声已经响了。说它像埋怨、像眷慕、像哭泣、像倾诉，四个比喻都在。顺着任何一条往下读，又会听到同一句余音。原文四者并存，这里转为简体、截到「缕」字。'],
    links:[['《前赤壁賦》· 维基文库','https://zh.wikisource.org/zh/前赤壁賦']]
  },
  {
    id:'prize',title:['The real prize','真正的奖赏'],author:'Richard Feynman',type:['Interview · excerpt in a BBC documentary','访谈 · BBC 纪录片所引片段'],
    line:'The prize is the pleasure of finding the thing out. The kick in the discovery. The observation other people use it.',
    script:'The prize is the [pleasure of finding the thing out|kick in the discovery|observation other people use it].',shelf:'prize',focus:2,
    note:['Feynman moves from understanding, to the jolt of finding something, to watching other people use it. In the subtitles only the first phrase has a subject and verb. We carry them forward. Wording checked against a transcript mirror.','费曼说的是奖赏。先是想通，再是发现那一刻的兴奋，最后是看见别人用它。字幕里只有第一句带有主语和系动词。我们把它们接到后两句前面。措辞据字幕镜像。'],
    links:[['The Fantastic Mr Feynman · 22:48–22:55 · transcript mirror','https://subsaga.com/bbc/life/2013/the-fantastic-mr-feynman.html#:~:text=The%20observation%20other%20people%20use%20it']]
  },
  {
    id:'garden',title:['Two ways to live','兰亭集序'],author:'王羲之',type:['Parallel clauses · Preface to the Orchid Pavilion','并列分句 ·《兰亭集序》'],
    line:'夫人之相与，俯仰一世，或取诸怀抱，悟言一室之内，或因寄所托，放浪形骸之外。',
    script:'夫人之相与，俯仰一世，或[取诸怀抱，悟言一室之内|因寄所托，放浪形骸之外]。',shelf:'garden',
    note:['After a shared reflection on a lifetime, the first 或 opens a room for conversation. The second opens a life outside it. Each alternative is a complete pair of clauses.','先说人与人相处，俯仰之间便是一生。第一个「或」写相对而谈，第二个「或」写放浪形骸。两个分支各带着自己的小句。采用「悟言」的传本，转为简体。'],
    links:[['《蘭亭集序》· 冯承素摹本释文','https://zh.wikisource.org/zh/蘭亭集序']]
  },
  {
    id:'one',title:['One device','一部设备'],author:'Steve Jobs',type:['Macworld · 2007 · English excerpt','Macworld 发布会 · 2007 · 英语原文节选'],
    line:'So, three things: a widescreen iPod with touch controls; a revolutionary mobile phone; and a breakthrough internet communications device. … this is one device.',
    script:'So, three things: [a widescreen iPod with touch controls|a revolutionary mobile phone|a breakthrough internet communications device]. … this is one device.',shelf:'device',focus:1,
    note:['Jobs names three products, then reveals they are one. The ellipsis skips his repeated list. This is a planned reveal. Each row is a description of the same object.','乔布斯先介绍三款产品，再揭晓它们其实是一件东西。省略号跳过了现场反复念出的清单。这里展示事先设计好的铺垫。'],
    links:[['Steve Jobs Archive · Speech at Macworld · 2007','https://book.stevejobsarchive.com/#:~:text=So%2C%20three%20things'],['Apple · Macworld San Francisco 2007','https://podcasts.apple.com/us/podcast/macworld-san-francisco-2007-keynote-address/id1473854035?i=1000756334348']]
  },
  {
    id:'date',title:['One date, two drafts','同一天，两份稿'],author:'Franklin D. Roosevelt',type:['Typescript and delivered address · 1941','打字稿与演讲定稿 · 1941'],
    line:'Yesterday, December 7, 1941—a date which will live in infamy—the United States of America was suddenly and deliberately attacked …',
    script:'Yesterday, December 7, 1941—a date which will live in [world history|infamy]—the United States of America was suddenly and deliberately attacked …',shelf:'history',focus:1,
    note:['The first typescript places the date in world history. A handwritten change gives it a moral judgment. We compare just those words inside the delivered opening.','打字稿把这个日子放进世界史。罗斯福的手写改动给了它一个道德判断。这里借定稿的前后文，只比较这一处，省略号表示节选。'],
    links:[['US National Archives · First typed draft','https://www.archives.gov/education/lessons/day-of-infamy'],['US National Archives · Address to Congress, transcript','https://www.archives.gov/milestone-documents/joint-address-to-congress-declaration-of-war-against-japan']]
  },
  {
    id:'tower',title:['On the tower','岳阳楼记'],author:'范仲淹',type:['Paired clauses · Yueyang Tower','分句对举 ·《岳阳楼记》'],
    line:'嗟夫！予尝求古仁人之心，或异二者之为，何哉？不以物喜，不以己悲。居庙堂之高，则忧其民；处江湖之远，则忧其君。是进亦忧，退亦忧；然则何时而乐耶？',
    script:'嗟夫！予尝求古仁人之心，或异二者之为，何哉？不以物喜，不以己悲。[居庙堂之高，则忧其民|处江湖之远，则忧其君]。是[进|退]亦忧；然则何时而乐耶？',shelf:'tower',
    note:['Each place carries its own object of concern. The next pair condenses those positions into two verbs. Their pairing in the source is fixed. Only the canvas allows new combinations.','第一处分开的是处境和所忧之人。第二处只剩「进」「退」两个字，两者共用「亦忧」。原文的对举有固定次序，独立换读是这里的实验。'],
    links:[['《岳阳楼记》· 维基文库','https://zh.wikisource.org/zh-hans/岳陽樓記'],['《岳陽樓記》· 繁體原文','https://zh.wikisource.org/zh-hant/岳陽樓記']]
  },
  {
    id:'station',title:['The platform','站台'],author:'Elseword',type:written,
    line:'For years I thought I could still hear my mother calling my name as the train pulled away, until my sister asked whether I remembered the sound of her voice, or the way everybody on the platform turned to see who she was calling.',
    script:'For years I thought I could still hear my mother calling my name as the train pulled away, until my sister asked whether I remembered [the sound of her voice|the way everybody on the platform turned to see who she was calling].',shelf:'station',focus:1,
    note:['The question starts as a memory of a sound. The second clause offers a picture of strangers turning their heads. The same memory could have reached us through either sense.','一句话到「我记得的究竟是什么」才分开。一条路是听见母亲的声音，另一条路是看见整座站台的人回头。']
  },
  {
    id:'rain',title:['After the rain','雨刚停'],author:'Elseword',type:written,
    line:'我们从电影院出来的时候，呃呃，然后然后，雨刚停。那条每天都要走的街，忽然显得安静、空旷，或者说，寂寥，连鞋底沾着水的声音都听得见。',
    script:'我们从电影院出来的时候，雨刚停。那条每天都要走的街，忽然显得[安静|空旷|寂寥]，连鞋底沾着水的声音都听得见。',focus:1,shelf:'quiet',relations:[['街','显得']],
    note:['Quiet describes sound. Empty describes space. 寂寥 brings the speaker into the street. Try moving the blend toward each of the three words.','安静说的是声音，空旷说的是空间。到「寂寥」，街上才有了说话的那个人。开头的气口可以消失，三种判断可以同时留下。']
  },
  {
    id:'tomorrow',title:['By the door','门边'],author:'Elseword',type:written,
    line:'When you asked why I was still standing by the door, I wanted to stay. I wanted to leave. I wanted you to ask me to stay.',
    script:'When you asked why I was still standing by the door, I wanted [to stay|to leave|you to ask me to stay].',shelf:'stay',focus:2,
    note:['The last attempt changes the subject of the action. The speaker can stay or leave alone. Asking requires somebody else.','说到最后，动作换了主语。留下和离开都可以自己做。希望你开口挽留，才把另一个人带进来。']
  },
  {
    id:'spring',title:['Spring wind','泊船瓜洲'],author:'王安石',type:['Reported revisions','笔记所载改字'],
    line:'京口瓜洲一水间，钟山只隔数重山。春风又绿江南岸，明月何时照我还？',
    script:'京口瓜洲一水间，钟山只隔数重山。春风又[到|过|入|满|绿]江南岸，明月何时照我还？',focus:4,shelf:'spring',relations:[['春风','江南岸']],
    note:['Hong Mai reports several attempts before 绿, “to turn green.” These are five choices the account names. The poem and the report are separate sources.','洪迈转述改字经过，称先后试了十来个字。这里把他点名的五个字放回全诗，转为简体。到、过、入、满写风的去向，绿让你看见了岸。'],
    links:[hong,['《泊船瓜洲》· 诗文及异文','https://www.cn3e.cn/shiwen/songdai/209908epz.html']]
  },
  {
    id:'door',title:['At the door','题李凝幽居'],author:'贾岛',type:['Literary anecdote','诗话典故'],
    line:'闲居少邻并，草径入荒园。鸟宿池边树，僧敲月下门。过桥分野色，移石动云根。',
    script:'闲居少邻并，草径入荒园。鸟宿池边树，僧[推|敲]月下门。过桥分野色，移石动云根。',focus:1,shelf:'door',
    note:['An anecdote in Shiren yuxie puts two gestures at the same door. Only one lets us hear the visitor. Here the poem is excerpted and set in simplified characters.','《诗人玉屑》收录了「推敲」的故事。推和敲是两个手势。用「敲」，人还没入画，先听到了声响。这里节选原诗，转为简体。'],
    links:[['《诗人玉屑》卷十五 · 僧敲月下門','https://zh.wikisource.org/zh/詩人玉屑/卷15#僧敲月下門'],['《題李凝幽居》· 维基文库','https://zh.wikisource.org/zh-hant/題李凝幽居']]
  },
  {
    id:'truths',title:['These truths','这些真理'],author:'Declaration of Independence',type:['Draft and adopted text · 1776','草稿与定稿 · 1776'],
    line:'We hold these truths to be self-evident, that all men are created equal, that they are endowed by their Creator with certain unalienable Rights,',
    script:'We hold these truths to be [sacred & undeniable|self-evident], that all men are created equal, that they are endowed by their Creator with certain unalienable Rights,',focus:1,shelf:'truth',
    note:['The first option comes from a reconstruction of Jefferson’s rough draft. The continuation comes from the adopted text. Other changes in the draft are outside this comparison.','第一种说法出自博伊德重构的杰斐逊早期草稿。为了单独比较这一处，后半句沿用通过的文本，截到 Rights。这个拼接没有重现草稿全文。'],
    links:[['Library of Congress · Reconstructed rough draft','https://www.loc.gov/exhibits/declara/ruffdrft.html'],['US National Archives · Adopted text','https://www.archives.gov/founding-docs/declaration-transcript']]
  },
  {
    id:'people',title:['The people','人民'],author:'Abraham Lincoln',type:['Parallel phrasing · 1863','排比 · 1863'],
    line:'… and that this government of the people, by the people, for the people, shall not perish from the earth.',
    script:'… and that this government [of|by|for] the people, shall not perish from the earth.',focus:1,shelf:'civic',
    note:['The Hay draft of the Gettysburg Address repeats a noun phrase with three different prepositions. Each preposition changes the people’s relation to government.','《葛底斯堡演说》海伊稿的结尾重复了三次 the people。把共同的 the people 放到后面，让三个介词单独改变人与政府的关系。'],
    links:[['Library of Congress · Gettysburg Address, Hay draft','https://www.loc.gov/exhibits/gettysburg-address/ext/trans-hay-draft.html']]
  },
  {
    id:'home',title:['Homesick','念家'],author:'Elseword',type:written,
    line:'When I heard someone speaking my own dialect on the train, I felt a sudden, um, um, warmth, longing, sorrow for a place I had wanted so badly to leave.',
    script:'When I heard someone speaking my own dialect on the train, I felt a sudden [warmth|longing|sorrow] for a place I had wanted so badly to leave.',focus:1,shelf:'feeling',relations:[['felt','sudden','place']],
    note:['There is a whole journey on either side of the pause. The three words can occupy the same moment.','有人在火车上说起自己的方言。想离开的地方和思念的地方是同一个。三个感受也可以同时成立。']
  },
  {
    id:'letter',title:['The ink spot','那个墨点'],author:'Elseword',type:written,
    line:'我把那封信放在台灯底下翻来覆去地看，才发现他写到「等你回来」的时候，笔尖在纸上停了很久。那一个墨点，看上去像句号，像一句话没说完的省略号，又像他在信的背面试过好几次、始终没能写出来的另一个字。',
    script:'我把那封信放在台灯底下翻来覆去地看，才发现他写到「等你回来」的时候，笔尖在纸上停了很久。那一个墨点，看上去像[句号|一句话没说完的省略号|他在信的背面试过好几次、始终没能写出来的另一个字]。',shelf:'ink',focus:2,
    note:['A mark on paper might finish a sentence, hold it open, or stand in for writing that never happened. All three readings begin at the mark.','同一个墨点，既可以结束一句话，也可以让话悬在那里，甚至可能藏着另一个没有写成的字。三种读法只写一次「像」。']
  },
  {
    id:'river',title:['Red Cliff','念奴娇·赤壁怀古'],author:'苏轼',type:['Reported variants','笔记所载异文'],
    line:'大江东去，浪淘尽，千古风流人物。故垒西边，人道是，三国周郎赤壁。乱石穿空，惊涛拍岸，卷起千堆雪。',
    script:'大江东去，浪淘尽，千古风流人物。故垒西边，人道是，三国周郎赤壁。乱石[穿空|崩云]，惊涛[拍|掠]岸，卷起千堆雪。',shelf:'river',
    note:['Hong Mai records variant readings in paired lines. The two junctions can be changed independently here. Some combinations belong only to this experiment.','洪迈记下的异文里，两处动词一起变了。在这里，两处分叉可以独立选择。自由组合出的读法未必见于传本。'],links:[hong,['《念奴嬌》·《御定詞譜》与《容齋續筆》版本对读','https://zh.wikisource.org/zh-hant/念奴嬌_赤壁懷古']]
  }
]
// A local variation cites the original text without attributing new words to
// its speaker. Imported files carry an identifier, never an arbitrary URL.
export function sourceOf(p:Piece){
  if(p.id!=='draft')return p
  return p.sourceId==='speed-zh'?translatedRate:pieces.find(item=>item.id===p.sourceId)
}
