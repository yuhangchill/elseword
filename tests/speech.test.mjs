import test from 'node:test'
import assert from 'node:assert/strict'
import {pieces} from '../src/pieces.ts'
import {suggestRepair,branchSelection} from '../src/revision.ts'
import {cleanBreaths,parsePhrase,reading} from '../src/logic.ts'

test('every scene has a lead-in and supports at least two readings',()=>{
  for(const p of pieces){
    const q=parsePhrase(p.script)
    assert.ok(q.chunks[0].text,p.id)
    assert.ok(q.chunks[0].text.length>=7,p.id)
    assert.ok(q.slots.every(row=>row.length>=2))
    for(const i of [0,1])assert.doesNotMatch(reading(p.script,q.slots.map(()=>i)),/[\[\]|]/)
  }
})
test('the five explicit repairs share the correct material and preserve the unedited source',()=>{
  for(const id of ['voice','speed','scope','painter','rain']){
    const p=pieces.find(s=>s.id===id)
    const proposal=suggestRepair(p.line)
    assert.equal(proposal?.script,p.script,id)
    assert.equal(proposal?.original,p.line)
  }
})
test('a speaker can pick up at the verb after a full subject',()=>{
  const pairs=[
    ['呃，呃，我以为我在等一个人，或者更准确地说，等一句让我留下的话。','我以为我在等[一个人|一句让我留下的话]。'],
    ['窗边的那个人一直在看一张照片，或者说，看一段他没赶上的日子。','窗边的那个人一直在看[一张照片|一段他没赶上的日子]。'],
    ['我想要的是一段时间，更准确地说，是一段不会被打扰的时间。','我想要的是一段[时间|不会被打扰的时间]。'],
    ['她在信里找一个答案，或者说，找一个肯听她说话的人。','她在信里找一个[答案|肯听她说话的人]。'],
    ['这个房间听起来很空，或者说，很安静。','这个房间听起来很[空|安静]。'],
    ['The room felt cold, or rather, empty.','The room felt [cold|empty].']
  ]
  for(const [line,script] of pairs)assert.equal(suggestRepair(line)?.script,script,line)
})
test('avoid inferring a repair from a quoted marker, plain repetition or a list',()=>{
  for(const line of ['他说「或者说，试试这个」。','我想见到她，或者说，他也想去。','the note read “or rather, never”','想，想，还是想。','没有，真的没有。','越来越亮，越来越近。','He went home, then came back.','[quiet|calm]','如怨如慕、如泣如诉。'])assert.equal(suggestRepair(line),undefined,line)
})
test('a repeated frame can be a deliberate parallel, with no explicit repair cue',()=>{
  const p=pieces.find(x=>x.id==='tomorrow')
  const a=suggestRepair(p.line)
  assert.equal(a.kind,'parallel')
  assert.equal(a.script,p.script)
  const b=suggestRepair('等火车慢下来的时候，我想回家。我想离开。我想你来车站接我。')
  assert.equal(b.kind,'parallel')
  assert.equal(b.script,'等火车慢下来的时候，我想[回家|离开|你来车站接我]。')
  assert.equal(suggestRepair('我想走。我想走。'),undefined)
  assert.equal(suggestRepair('她说「我想回家。我想留下。」'),undefined)
})

test('only conservative filler patterns are removed',()=>{
  for(const line of ['他说「呃呃」然后笑了。','我说，嗯。','我很、很想听。','余额，额度和税额都没变。','名额，额外的名额。','I said “um, um” twice.','再看一看，然后记下来。','然后他换了一个说法。','想念，牵挂，或者说，惦记。','We will, we will remember.'])assert.equal(cleanBreaths(line),line)
  assert.equal(cleanBreaths('然后，然后，嗯嗯，雨停了。'),'雨停了。')
  assert.equal(cleanBreaths('It felt, uh, um, like rain.'),'It felt like rain.')
})
test('select an arbitrary constituent while preserving surrounding whitespace and punctuation',()=>{
  const value='I wanted to leave before dawn.'
  const choice=branchSelection(value,8,18)
  assert.equal(choice.script,'I wanted [to leave|] before dawn.')
  assert.equal(choice.position,choice.script.indexOf(']'))
  assert.equal(branchSelection(choice.script,10,15),undefined)
  assert.equal(branchSelection('我还在等。',3,4).script,'我还在[等|]。')
})
test('reject nested, incomplete, duplicate or malformed alternatives',()=>{
  for(const line of ['[a|[b|c]]','[a|]','[a|a]','[a|b','[]','[a|b|c|d|e|f]','[a|b][c|d][e|f][g|h]'])assert.throws(()=>parsePhrase(line))
})

test('Chinese shared tails, English resumed frames and literal short refusals',async()=>{
  const {translatedRate}=await import('../src/pieces.ts')
  const {compactScript}=await import('../src/shared.ts')
  const p=suggestRepair(translatedRate.line)
  assert.equal(p.script,translatedRate.script)
  assert.equal(p.script.split('得有多快').length,2)
  assert.equal(compactScript('测量[宇宙膨胀得有多快|它的膨胀速度减慢得有多快]。'),'测量[宇宙膨胀|它的膨胀速度减慢]得有多快。')
  assert.equal(compactScript('a government [of the people|by the people|for the people].'),'a government [of|by|for] the people.')
  assert.equal(compactScript('I heard [the sound of the rain|the echo of the rain].'),'I heard the [sound|echo] of the rain.')
  assert.equal(compactScript('[一个人|一句话]'),'[一个人|一句话]')
  assert.equal(compactScript('[the reason|the sole reason]'),'[the reason|the sole reason]')
  for(const raw of ['不，不是那天。','嗯，我有点担心。','我，我可能记错了。','No, no, I mean it.','“um, um”','嗯。'])assert.equal(cleanBreaths(raw),raw)
})
