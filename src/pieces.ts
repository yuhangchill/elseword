import type {Placed} from './plane.ts'
export type Pair = [string,string]
export type Piece = {
  board?:Placed[], id:string, title:Pair, author:string, type:Pair, script:string,
  line:string, note: Pair, links?:[string,string][], shelf:string, focus?:number, blend?:number[],
}
const hong: [string,string] = ['洪迈 ·《容斋随笔》所收〈诗词改字〉','https://www.shidianguji.com/zh/book/SBCK363/chapter/1j74185td56bc_486']
const written: Pair = ['Original study','原创习作']
export const pieces:Piece[]=[
  {
    id:'home', title:['Homesick','念家'], author:'Elseword', type:written,
    line:'I felt, um, um, warmth, longing, sorrow for home.',
    script:'I felt [warmth|longing|sorrow] for home.', focus:1, shelf:'feeling',
    note:['A pause, then three feelings in quick succession. The hesitation can go. All three feelings belong to the same moment.','停了一下，三个词接连冒出来。气口可以拿掉，三个感受却属于同一刻。']
  },
  {
    id:'spring', title:['Spring wind','泊船瓜洲'], author:'王安石', type:['Reported revisions','笔记所载异文'],
    line:'春风又绿江南岸，明月何时照我还。', script:'春风又[到|过|入|满|绿]江南岸。', focus:4, shelf:'spring',
    note:['Hong Mai recounts four earlier verbs before 绿, “to turn green.” His account mentions other trials too. Only the five named choices appear here, in simplified characters.','洪迈转述改字经过，称先后试了十来个字。这里只排出文中点名的五个字，转为简体。到、过、入、满写风的去向，绿让你看见了岸。'], links:[hong]
  },
  {
    id:'one', title:['One device','一部设备'], author:'Steve Jobs', type:['Keynote · 2007','发布会 · 2007'],
    line:'An iPod, a phone, and an Internet communicator.', script:'[an iPod|a phone|an Internet communicator] iPhone', shelf:'device', focus:1,
    note:['Jobs repeats the list at Macworld, then reveals one device. Each branch names a function. Grouping those phrases beside the name is our reading of the reveal.','乔布斯在 Macworld 反复说出这组词，最后揭晓是一部设备。三项功能都成立。把它们写在同一个名字旁边，是这里对演讲的编排。'],
    links:[['Steve Jobs Archive · Make Something Wonderful','https://book.stevejobsarchive.com/#:~:text=An%20iPod%2C%20a%20phone'],['Apple · Macworld San Francisco 2007','https://podcasts.apple.com/us/podcast/macworld-san-francisco-2007-keynote-address/id1473854035?i=1000756334348']]
  },
  {
    id:'door',title:['At the door','题李凝幽居'],author:'贾岛',type:['Literary anecdote','诗话典故'],
    line:'鸟宿池边树，僧敲月下门。',script:'僧[推|敲]月下门。',focus:1,shelf:'door',
    note:['A story preserved in Shiren yuxie puts two gestures at the same door. 推 pushes it. 敲 knocks on it. Only one lets us hear the visitor before we see him.','《诗人玉屑》收录了“推敲”的故事。同一扇门，推和敲是两个手势。用“敲”，人还没入画，先听到了声响。'],
    links:[['《诗人玉屑》卷十五 · 僧敲月下門','https://zh.wikisource.org/zh/詩人玉屑/卷15#僧敲月下門']]
  },
  {
    id:'prize',title:['The prize','发现的乐趣'],author:'Richard Feynman',type:['Interview excerpt','访谈片段'],
    line:'The prize is the pleasure of finding the thing out. The kick in the discovery.',
    script:'The prize is [the pleasure of finding the thing out|the kick in the discovery].',shelf:'prize',
    note:['In an interview excerpt reused by the BBC, Feynman names the reward twice. The second phrase gives discovery a physical jolt. We align both after “is.”','费曼在 BBC 纪录片引用的访谈中连用两种说法。第二句里的 kick 让发现有了身体感。这里把两句接在同一个 is 后面。'],
    links:[['The Fantastic Mr Feynman · BBC, opening captions 00:29–00:34 (transcript mirror)','https://subsaga.com/bbc/life/2013/the-fantastic-mr-feynman.html']]
  },
  {
    id:'rain',title:['After rain','雨刚停'],author:'Elseword',type:written,
    line:'呃呃，然后然后，雨停了。街上很安静、空旷，或者说，寂寥。',script:'雨停了。街上很[安静|空旷|寂寥]。',focus:1,shelf:'quiet',
    note:['Quiet describes sound. Empty describes space. 寂寥 brings the speaker into the street. The opening stutter can disappear without collapsing these distinctions.','安静说的是声音，空旷说的是空间。到“寂寥”，街上才有了说话的那个人。开头的气口可以消失，三种判断可以同时留下。']
  },
  {
    id:'truths',title:['These truths','这些真理'],author:'Declaration of Independence',type:['Textual revisions · 1776','草稿与定稿 · 1776'],
    line:'We hold these truths to be self-evident,',script:'We hold these truths to be [sacred & undeniable|self-evident].',focus:1,shelf:'truth',
    note:['A reconstruction of Jefferson’s early draft and the adopted text diverge at this hinge. These are stages of a collective revision.','这里对读的是朱利安·博伊德重构的杰斐逊早期草稿与通过的文本。这段文字历经多人修订。'],
    links:[['Library of Congress · Reconstructed rough draft','https://www.loc.gov/exhibits/declara/ruffdrft.html'],['US National Archives · Adopted text','https://www.archives.gov/founding-docs/declaration-transcript']]
  },
  {
    id:'people',title:['The people','人民'],author:'Abraham Lincoln',type:['Parallel phrasing · 1863','排比 · 1863'],
    line:'government of the people, by the people, for the people, shall not perish from the earth.',
    script:'government [of|by|for] the people', focus:1, shelf:'civic',
    note:['The Gettysburg Address repeats two words. Folding the phrase brings out the work done by three small prepositions. Each one changes the relation.','《葛底斯堡演说》里，反复出现的 the people 折到一起，三个介词各自承担的关系便显了出来。'],
    links:[['Library of Congress · Gettysburg Address, Hay draft','https://www.loc.gov/exhibits/gettysburg-address/ext/trans-hay-draft.html']]
  },
  {
    id:'date',title:['A date','这一天'],author:'Franklin D. Roosevelt',type:['Typescript revision · 1941','打字稿改笔 · 1941'],
    line:'a date which will live in infamy',script:'a date which will live in [world history|infamy]',focus:1,shelf:'history',
    note:['Roosevelt changed the opening of his dictated draft by hand. The first phrasing places a day in time. The second passes judgment on it.','罗斯福亲笔修改了口述打字稿的开场。前一个说法把这一天放进时间里，后一个说法作出了判断。'],
    links:[['US National Archives · First typed draft','https://www.archives.gov/education/lessons/day-of-infamy']]
  },
  {
    id:'river',title:['Red Cliff','念奴娇·赤壁怀古'],author:'苏轼',type:['Reported variants','笔记所载异文'],
    line:'乱石穿空，惊涛拍岸。',script:'乱石[穿空|崩云]，惊涛[拍岸|掠岸]。',shelf:'river',
    note:['Hong Mai records variant readings in paired lines. The two junctions here are independent. Some combinations are made possible by the interface alone.','洪迈记下的异文里，两处动词一起变了。在这里，两处分叉可以独立选择。自由组合出的读法未必见于传本。'],links:[hong]
  },
  {
    id:'tomorrow',title:['Tomorrow','明天'],author:'Elseword',type:written,
    line:'I want to stay. I want to leave. I want to be asked to stay.',script:'I want [to stay|to leave|to be asked to stay].',shelf:'stay',focus:2,
    note:['A correction can carry a second wish. Try pressing the layers together, then let them drift apart again.','改口的时候，也许说出了第二个愿望。试着把这些话压到一起，再让它们慢慢分开。']
  }
]
