import {clauses} from './clauses.ts'
import {extra,phrases} from './vocabulary.ts'
// Candidate shelves are editorial. Scores and fingerprints use unglossed strings.
export const shelves:Record<string,string[]>={
  ...clauses,
  feeling:'nostalgia|yearning|saudade|homesickness|melancholy|Sehnsucht|affection|love|sorrow|tenderness|heartache|grief|warmth|longing|joy|regret|comfort|loneliness|desire|loss|absence|bittersweet|wistfulness|delight|remembrance|fondness|hiraeth|nostalgie|想念|惦念|思慕|乡愁|眷恋|惆怅|怀念|怀旧|依恋|相思|牵挂|思乡|寂寞|温暖|哀愁|郷愁|懐かしさ|añoranza|tristeza|carinho|Heimweh|nostalgia de casa|reminiscence|motivation|nostalgic|calm|sadness|bliss|familiarity'.split('|'),
  quiet:'安静|沉默|寂寞|平静|孤独|宁静|幽静|寂静|沉静|寂寥|寥落|清寂|落寞|安宁|静谧|安谧|空旷|空荡|空寂|萧瑟|清冷|冷清|肃静|寂然|清幽|恬静|阒寂|quiet|silence|emptiness|solitude|stillness|serenity|hush|Stille|静けさ|静寂|tranquillité|deserted|peaceful|lonely|alone'.split('|'),
  spring:'来|临|返|归|至|抵达|经过|吹过|掠过|穿过|路过|进入|侵入|吹入|渗入|融入|盈|遍|溢|充满|铺满|洒满|漫过|涨|染|染绿|新绿|青|碧|翠|碧绿|生长|萌发|发芽|发青|春意|苏醒|吹拂|唤醒|拂|润|暖|青翠|verdant|green|overflows|arrives|enters|passes|fills|verdir|verdure|緑|青々'.split('|'),
  door:'扣|叩|敲打|敲击|叩响|叩门|敲门|轻敲|拍|拍打|触碰|击|推开|推门|推入|轻推|叩问|按|撞|抵|开|推搡|触|碰|摇|唤|探|访|knock|nudge|push|tap|rap|strike|frapper|klopfen|叩く'.split('|'),
  device:'phone|mobile phone|smartphone|iPhone|music player|iPod|telephone|device|internet|connection|technology|communicator|media player|mobile device|pocket computer|communication|music|multimedia|handset|computer|portable|network|interface|multifunctional|communication device|手机|智能手机|音乐播放器|通讯器|移动设备|电话|便携式播放器|携帯電話|Telefon|téléphone'.split('|'),
  truth:'obvious|evident|divine|holy|manifest|sacred|indisputable|undeniable|absolute|axiomatic|unquestionable|inherent|certain|universal|true|inviolable|irrefutable|beyond dispute|clear|truth|divinity|certainty|神圣|不可否认|不言自明|不证自明|无可辩驳|理所当然|显而易见|évident|heilig'.split('|'),
  civic:'by the people|for the people|of the people|from|towards|on behalf of|with|through|from the people|belonging to|on|in|for everyone|with the people|citizens|belonging|purpose|agency|source|民有|民治|民享|由|为了|属于|来自|pour|par|de|für|von|durch'.split('|'),
  history:'dishonour|disgrace|memory|notoriety|shame|history|ignominy|dishonor|disrepute|remembrance|posterity|collective memory|a historical record|the past|fame|a scandal|condemnation|international history|an outrage|耻辱|历史|世界史|恶名|史册|污名|臭名|遗臭万年|记忆|honte|Schande|infamie|Geschichte'.split('|'),
  prize:'pleasure|finding out|the joy of discovery|understanding|the excitement of learning|delight|the thrill of discovery|exhilaration|a surprise|insight|revelation|joy|curiosity|excitement|a breakthrough|the reward|the rush of discovery|the moment of insight|wonder|discovery|satisfaction|a realization|发现|欣喜|恍然大悟|顿悟|发现的喜悦|求知的乐趣|好奇心|惊喜|émerveillement|Freude'.split('|'),
  river:'冲天|凌空|破空|裂空|穿云|云散|飞溅|崩裂|破云|钻入云中|高耸|碎裂|奔涌|击岸|扑岸|冲岸|拂过|掠过|拍打|拍击|击打|冲刷|席卷|浪涌|pierce|shatter|soar|sweep|crash|strike the shore|skim|brush|beat|surge|éclater'.split('|'),
  stay:'to linger|to remain|to belong|to be wanted|to be missed|to be needed|to be held|to go|to go home|to return|to be invited|to wait|to escape|to hesitate|to depart|to change my mind|to be remembered|to come back|to be loved|to be alone|to be asked|to be free|留下|离开|挽留|被挽留|依依不舍|牵挂|舍不得|归属感|partir|rester|bleiben|帰る'.split('|'),
  more:'happy|sad|angry|tired|afraid|sorry|scared|lost|fear|hope|worry|anxiety|calm|relief|freedom|joyful|content|overwhelmed|gentle|kind|tender|bitter|sweet|rough|soft|smooth|silky|fluid|slow|quick|bright|faint|deep|light|dark|cold|warm|heavy|empty|full|beautiful|lovely|still|quietly|safe|close|distant|strange|familiar|hear|see|feel|remember|miss|forget|invent|imagine|know|wish|think|stay|leave|love|like|care|wait|home|dream|ocean|rain|sea|wind|blue|red|sky|morning|night|past|memory|time|silence|you|I|us|we|place|person|moment|here|there|柔软|轻柔|温柔|轻盈|柔和|平和|温和|丝滑|流畅|细腻|舒适|暖和|柔顺|光滑|开心|悲伤|难过|难受|高兴|喜悦|快乐|幸福|轻松|释然|安心|不安|难舍|失落|焦虑|怕|爱|喜欢|讨厌|温馨|孤单|迟疑|犹豫|透明|距离|昏暗|模糊|记忆|记得|遗忘|熟悉|陌生|遥远|听见|看见|感到|人|我|你|家|海|风|雨|蓝|红|白|黑|明亮|走|回|想|念|暖|冷|轻|重|慢|快|软|美|好|短|长|梦|轻快|缓慢|期待|盼望|忧郁|悸动|恍惚|怅然|惘然|缱绻|愉悦|欢喜|清醒|自由|清爽|喜欢你|爱你|优雅|精致|流动|靠近|消失|模棱两可|微妙|安心感|寂しい|amour|amore|amabilidad|gemütlich|Heimat'.split('|')
}
export const lexicon=[...new Set([...Object.values(shelves).flat(), ...extra,...phrases])]
export const translations:Record<string,PairOfGlosses>={
  静けさ:['JA · quiet or stillness','日语 · 安静、寂静'],
  清寥:['ZH · quiet and desolate','中文 · 清静冷落'],
  寂然:['ZH · in utter stillness','中文 · 寂静无声的样子'],
  空寂:['ZH · empty and hushed','中文 · 空旷而寂静'],
  幽静:['ZH · secluded and quiet','中文 · 幽雅、安静'],
  叩く:['JA · to strike or tap','日语 · 敲、叩、拍打'],
  yearning:['EN · an intense longing','英语 · 殷切的渴望'],
  tenderness:['EN · gentleness or affection','英语 · 温柔、柔情'],
  sadness:['EN · sorrow or unhappiness','英语 · 悲伤'],
  携帯電話:['JA · mobile phone','日语 · 移动电话'],
  tristeza:['PT / ES · sadness','葡语 / 西语 · 悲伤'],
  carinho:['PT · affection','葡语 · 关爱、柔情'],
  saudade:['PT · longing for someone or something absent','葡语 · 对缺席之人或事的怀念'],
  Sehnsucht:['DE · intense yearning','德语 · 强烈的渴望'],
  Heimweh:['DE · missing home','德语 · 思乡'],
  乡愁:['ZH · homesickness','中文 · 思念故乡的愁绪'],
  眷恋:['ZH · lingering affection','中文 · 留恋、不舍'],
  惆怅:['ZH · wistful sadness','中文 · 失意的愁绪'],
  hiraeth:['CY · a longing for home','威尔士语 · 对家园的思念'],
  añoranza:['ES · yearning for something past','西语 · 对往昔的眷念'],
  郷愁:['JA · nostalgia','日语 · 乡愁'], 懐かしさ:['JA · fond remembrance','日语 · 怀念'],
  阒寂:['ZH · utterly silent','中文 · 寂静无声'], Stille:['DE · stillness','德语 · 寂静'],
  寂寥:['ZH · a lonely quiet','中文 · 寂静，冷清'], 想念:['ZH · missing someone','中文 · 思念'],
}
type PairOfGlosses=[string,string]
