import {candidates,describe,disputed,emptyBoard,factKey,name,normalized,parseFacts,stages,topic,type Board,type Bulletin,type Fact} from './shared.ts'
import type {Meeting,Op} from './meeting.ts'
import {check,clean,host} from './rules.ts'

export function upgrade(r:Meeting){
  if(r.board){
    if(r.board.revision===undefined&&r.board.facts.length)r.board.revision=1
    return
  }
  r.board=emptyBoard()
  r.board.sessions.push({topic:r.title,at:r.created,...(r.mode==='done'?{end:r.entries.at(-1)?.at||r.created,summary:'舊版會議'}:{})})
}
function next(b:Board){return String(++b.serial)}
function publish(r:Meeting,type:Bulletin['type'],text:string,now:number,to?:number[]){
  const b=r.board
  const targets=r.seats.flatMap((s,i)=>s.enabled&&(!to||to.includes(i))?[i]:[])
  if(!targets.length)return
  b.events.unshift({id:next(b),type,text,at:now,targets,receipts:{}})
  b.events.length=Math.min(b.events.length,120)
}
export function announceStart(r:Meeting,now:number){
  publish(r,'start',topic(r)+' · 共 '+r.rounds+' 輪。請確認通知並依序提出你的觀點。',now)
}
export function endSession(r:Meeting,now:number,note=''){
  const b=r.board,s=b.sessions.at(-1)
  check(s&&!s.end,'此場會議已結束',409)
  const open=b.tasks.filter(t=>t.stage!==2).length
  const unresolved=b.facts.filter(disputed).length
  s.end=now
  s.summary=note||'尚有 '+unresolved+' 項歧見、'+open+' 件未完成任務。請核對最新記憶及分工。'
  publish(r,'end',topic(r)+' · '+s.summary,now)
}
function addFacts(r:Meeting,op:Op,me:number,now:number,source:number){
  const b=r.board
  const lines=parseFacts(clean(op.text,5600))
  check(lines.length>0&&lines.length<=25,'請一次匯入 1 至 25 行記憶。')
  const changed=new Set<Fact>()
  for(const line of lines){
    check(line.label&&line.value,'每行請填「項目：內容」，例如「回程日期：1/17」。')
    const label=clean(line.label,48),value=clean(line.value,480),key=factKey(label)
    check(key,'請輸入項目名稱。')
    let f=b.facts.find(f=>f.key===key)
    if(!f){f={key,label,versions:[]};b.facts.push(f)}
    if(candidates(f).some(c=>normalized(c.value)===normalized(value)&&c.sources.includes(source)))continue
    f.versions.push({value,source,by:me,at:now,rev:(b.revision??0)+1})
    changed.add(f)
  }
  if(!changed.size)return false
  b.revision=(b.revision??0)+1
  check(b.facts.length<=80&&b.facts.reduce((n,f)=>n+f.versions.filter(v=>!v.decision).length,0)<=240,'記憶已滿，請匯出後另建圓桌。')
  const conflicts=[...changed].filter(disputed)
  const message=name(r,source)+(source!==me?'（主持人代貼）':'')+' 更新 '+changed.size+' 項記憶'+(conflicts.length?'，其中 '+conflicts.length+' 項有歧見':'')+'。'
  publish(r,'memory',message,now,r.seats.map((_,i)=>i).filter(i=>i!==me))
  return true
}
function validDate(s:string){
  if(!s)return true
  const d=new Date(s)
  return /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s
}
export function boardAction(r:Meeting,op:Op,me:number,now:number){
  const b=r.board,admin=me===host
  const isOwner=(i:unknown):i is number=>typeof i==='number'&&Number.isInteger(i)&&i>=host&&i<r.seats.length
  switch(op.kind){
    case 'synced':{
      check(!admin,'請用自己的席位確認。',403)
      check(op.rev&&op.rev===b.revision,'記憶版本已變更，請重新核對。',409)
      if(b.synced?.[me]?.rev===op.rev)return false
      b.synced??={}
      b.synced[me]={rev:op.rev,at:now}
      return true
    }
    case 'ack':{
      check(!admin,'請以自己的席位確認。',403)
      const item=b.events.find(b=>b.id===op.target)
      check(item&&item.targets.includes(me),'這則通知不屬於此席位。',403)
      if(item.receipts[me])return false
      item.receipts[me]=now
      if(op.receiver==='cli')(item.listeners??=[]).push(me)
      return true
    }
    case 'remind':{
      const item=b.events.find(x=>x.id===op.target)
      check(item&&item.targets.some(i=>r.seats[i].enabled&&!item.receipts[i]),'沒有等待確認的席位。')
      check(!item.reminder||now-item.reminder>=10000,'請稍候再提醒。')
      item.reminder=now
      return true
    }
    case 'memory':{
      const source=op.seat??me
      check(isOwner(source)&&(admin||source===me),'只能以自己的席位新增記憶。',403)
      if(!addFacts(r,op,me,now,source))return false
      break
    }
    case 'decide':{
      const f=b.facts.find(f=>f.key===op.target)
      check(f,'找不到記憶。')
      const value=clean(op.text,480)
      check(!/[\r\n]/.test(value),'請用一行記錄決議。')
      check(b.facts.reduce((n,x)=>n+x.versions.filter(v=>v.decision).length,0)<200,'已達決議上限。')
      b.revision=(b.revision??0)+1
      f.versions.push({value,source:host,by:host,at:now,decision:true,rev:b.revision})
      publish(r,'decision',f.label+'　'+value,now)
      break
    }
    case 'summary':{
      const s=b.sessions.at(-1)
      check(s&&s.end&&r.mode==='done','請等散會後再補充結論。',409)
      const note=clean(op.text,800)
      check((s.prior?.length??0)<20,'此場已達補充次數上限。')
      if(s.summary)(s.prior??=[]).push(s.summary)
      s.summary=note
      publish(r,'decision',topic(r)+' · '+note,now)
      break
    }
    case 'task':{
      const owner=op.seat
      check(isOwner(owner)&&(owner===host||r.seats[owner].enabled),'請指定有效的負責人。')
      const title=clean(op.text,240),due=clean(op.due??'',10,0)
      check(validDate(due),'請確認日期。')
      const old=b.tasks.find(t=>t.id===op.target)
      if(op.target)check(old,'找不到任務。')
      if(old){
        if(old.owner!==owner&&old.owner!==host)publish(r,'task','已改派給 '+name(r,owner)+' · '+old.title,now,[old.owner])
        if(old.owner!==owner){old.stage=0;old.note=''}
        Object.assign(old,{owner,due,title,at:now,by:me})
      }else{
        check(b.tasks.length<80,'此圓桌最多 80 件任務。')
        b.tasks.unshift({id:next(b),title,due,owner,stage:0,note:'',by:me,at:now})
      }
      if(owner!==host)publish(r,'task',(old?'更新任務':'新任務')+' · '+title+(due?' · '+due:'') ,now,[owner])
      break
    }
    case 'progress':{
      const t=b.tasks.find(x=>x.id===op.target)
      check(t,'找不到任務。')
      check(admin||t.owner===me,'只能回報分給自己的任務。',403)
      const stage=op.stage
      check(typeof stage==='number'&&Number.isInteger(stage)&&stage>=0&&stage<stages.length)
      const note=clean(op.text??t.note,480,0)
      Object.assign(t,{stage,note,by:me,at:now})
      if(admin&&t.owner!==host)publish(r,'task',stages[stage]+' · '+t.title,now,[t.owner])
      break
    }
    case 'call':{
      check(b.sessions.length<40&&r.entries.length<200,'請匯出後另建圓桌。')
      const rounds=op.rounds
      check(typeof rounds==='number'&&Number.isInteger(rounds)&&rounds>=1&&rounds<=5)
      const f=op.target?b.facts.find(x=>x.key===op.target):null
      if(op.target)check(f&&disputed(f),'這項歧見已有新進度。',409)
      const newTopic=clean(op.text,100)
      let note=clean(op.note??'',1200,0)
      if(f)note='請核對以下歧見，各自說明依據和建議，等待主持人定案。\n'+describe(r,f).slice(0,1650)+'\n'+note
      check(r.entries.reduce((n,m)=>n+m.text.length,0)+note.length<=150000,'發言已滿，請另建圓桌。')
      if(r.mode!=='done')endSession(r,now)
      b.sessions.push({topic:newTopic,at:now})
      r.queue=r.seats.flatMap((s,i)=>s.enabled?[i]:[])
      check(r.queue.length,'請先啟用至少一個席位。')
      r.rounds=rounds;r.round=1;r.mode='live'
      if(note)r.entries.push({id:'agenda-'+b.sessions.length,from:host,text:note,round:1,at:now,session:b.sessions.length})
      announceStart(r,now)
      break
    }
    default:return undefined
  }
  r.epoch++
  return true
}
