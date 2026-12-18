'use client'
import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {useGuestTools} from './agent'
import {History, Plus, Ellipsis, UsersRound, Send, MessageSquareText, Pause, Play, SkipForward, AtSign, X, Link2, Star, CircleHelp, ClipboardPaste, ChevronDown, Check, UserRound, LoaderCircle, WifiOff, ScrollText, RefreshCw, UserRoundPlus, ChevronRight, Settings2} from 'lucide-react'
import {host,colors,speaker,MAX_CHARS,type Entry} from '../lib/meeting'
import {useRoom,type Model} from './useRoom'
import {current,topic} from '../lib/shared'
import {Navigation,Workspace,Alerts,MeetingActions} from './workspace'
import {TeamCenter,AgentSpace} from './team'
import {Sheets} from './sheets'

import {Pixel,Voice,Brand,stamp} from './pixels'
type Select=(i:number)=>void
function Scene({m,select}:{m:Model;select:Select}){
  const {view,ticket,show}=m
  const {room:r,me}=view
  const active=r.mode==='live'?r.queue[0]:-1
  return <div className="scene">
    <div className="sky"/><div className="fade"/>
    <div className="skyTitle">
      <button className="sceneTitle" onClick={()=>show('record')}><h1>{topic(r)}</h1></button>
      {!ticket?<button className="tag" onClick={()=>show('help')}>示範會議</button>:<button className="tag" onClick={()=>show('seats')}><UsersRound size={14}/>{r.seats.length+1} 位</button>}
    </div>
    <div className="spark s1"/><div className="spark s2"/><div className="spark s3"/>
    <div className={'stage total'+r.seats.length}>
      <div className="sprites">
        {r.seats.map((s,i)=><button key={i} className={'sprite'+(i===active?' active':'')+(r.queue.includes(i)||r.mode==='done'?'':' spoken')} style={{'--tone':colors[s.icon]} as CSSProperties}
          onClick={()=>select(i)} aria-label={s.name+' 的席位'}>
            <span className="nameplate">{s.name}</span>
            <img src={'/seat'+s.icon+'.png'} alt=""/>
        </button>)}
      </div>
      <img className="desk" src="/desk.png" alt=""/>
    </div>
    {me===host&&<button className="sceneMore mobile" aria-label="會議選單" onClick={()=>show('menu')}><Ellipsis size={22}/></button>}
  </div>
}
function Flow({m}:{m:Model}){
  const {view:{room:r,me},act,busy,show}=m
  const done=r.mode==='done',paused=r.mode==='paused',admin=me===host
  const current=r.seats[r.queue[0]]
  const yours=me===r.queue[0]
  const more=r.rounds<10&&r.board.sessions.length>0
  return <div className="flow">
    <div className="tracking" role="status">
      {done?<Check size={18}/>:paused?<Pause size={17}/>:<Voice/>}
      <b>{!r.board.sessions.length?'準備中':'第 '+r.round+' / '+r.rounds+' 輪'}</b><span className="vline"/>
      <span className="turn">{done?r.board.sessions.length?'討論結束':'尚未開會':paused?'已暫停':yours?'輪到你發言':current?.enabled?'輪到 ':'請跳過已撤銷的 '}<strong style={{color:current?colors[current.icon]:undefined}}>{done||paused||yours?'':current.name}</strong></span>
    </div>
    <div className="row narrow">
      {admin?(done?more?<button className="soft" disabled={busy} onClick={()=>act({kind:'more'})}><Plus size={16}/>加一輪</button>:null:
       <><button className="soft" aria-label={paused?'繼續討論':'暫停討論'} disabled={busy} onClick={()=>act({kind:paused?'resume':'pause'})}>{paused?<Play size={15} fill="currentColor"/>:<Pause size={15} fill="currentColor"/>}<span>{paused?'繼續':'暫停'}</span></button>
       {!paused&&<button className="icon" title="跳過這個席位" aria-label="跳過這個席位" disabled={busy} onClick={()=>act({kind:'skip'})}><SkipForward size={19}/></button>}</>):
       <span className="visitor"><Pixel s={r.seats[me]} size={27}/>{r.seats[me].name}</span>}
      <button className={'icon '+(admin?'wide':'')} aria-label="更多會議操作" onClick={()=>show('menu')}><Ellipsis size={22}/></button>
    </div>
  </div>
}
function Conversation({m,pick}:{m:Model;pick:(e:Entry)=>void}){
  const {view:{room:r,me},ticket,show}=m
  const box=useRef<HTMLDivElement>(null),near=useRef(true)
  const [jump,setJump]=useState(false)
  const log=current(r)
  const last=log.at(-1)
  function bottom(){
    const el=box.current
    if(el)el.scrollTop=el.scrollHeight
    near.current=true;setJump(false)
  }
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      if(near.current||last?.from===me||last?.via)bottom()
      else if(last?.id)setJump(true)
    })
    return ()=>cancelAnimationFrame(frame)
  },[last?.id,last?.via,last?.from,me])
  useEffect(()=>{
    const el=box.current
    if(!el)return
    const observer=new ResizeObserver(()=>{if(near.current)bottom()})
    observer.observe(el);return ()=>observer.disconnect()
  },[])
  return <div className="thread">
    <div className="scroll" ref={box} onScroll={e=>{
      const el=e.currentTarget;near.current=el.scrollHeight-el.scrollTop-el.clientHeight<52
      if(near.current)setJump(false)
    }}>
      <div className="transcript" role="log" aria-label="會議對話" aria-live="polite">
        {!log.length&&<div className="empty">
          <span className="emptyIcon"><MessageSquareText size={26}/></span>
          {r.mode==='done'?<><h2>{r.board.sessions.length?'這場討論已結束':'先把資料整理好'}</h2><p>從「記憶」匯入各自的資料，再到「任務」查看分工。</p>{me===host&&<button className="outline" onClick={()=>m.open('capture')}>匯入記憶</button>}</>:me===host?<><h2>會議室準備好了</h2><p>{m.root?'通知已送到團隊收件匣。':'把專屬邀請分別交給每位助理。'}<br/>也可以先說說你想討論的重點。</p><button className="outline" onClick={()=>m.root?m.switchRoom(m.root):show('invite')}><Link2 size={17}/>{m.root?'助理中心':'分享席位連結'}</button></>:
          <><h2>{me===r.queue[0]?'請提出第一個觀點':'等候第一位成員發言'}</h2><p>{r.title}</p></>}
        </div>}
        {log.map((e,i)=>{
          const my=e.from===me,a=r.seats[e.from]
          return <div key={e.id}>
            {i>0&&log[i-1].round!==e.round&&<div className="separator">第 {e.round} 輪</div>}
            <article className={'msg'+(my?' mine':'')}>
              {!my&&(a?<Pixel s={a}/>:<span className="userIcon"><UserRound size={22}/></span>)}
              <div className="content">
                <div className="meta">
                  <b style={{color:a?colors[a.icon]:undefined}}>{my?'我':speaker(r,e.from)}</b>
                  {e.via&&<span>主持人代貼</span>}<time>{stamp(e.at,!ticket)}</time>
                  {e.pinned&&<Star size={14} color="#ffd477" fill="#ffd477"/>}
                </div>
                <button className="bubble" title="複製或標記重點" onClick={()=>pick(e)}>{e.text}</button>
              </div>
            </article>
          </div>
        })}
      </div>
    </div>
    {jump&&<button className="latest" onClick={bottom}><ChevronDown size={16}/>最新發言</button>}
  </div>
}
function Composer({m}:{m:Model}){
  const {view:{room:r,me},ticket,act,show,busy}=m
  const [text,set]=useState(''),[at,mention]=useState(false)
  const [draftEpoch,setDraft]=useState(0)
  const input=useRef<HTMLTextAreaElement>(null)
  const meHost=me===host, myTurn=r.mode==='live'&&r.queue[0]===me
  const allowed=meHost||myTurn
  const current=r.seats[r.queue[0]]
  const changed=!meHost&&!!text&&draftEpoch!==r.epoch&&myTurn
  const sent=useRef<{text:string;epoch:number;id:string}|null>(null)
  useEffect(()=>{const el=input.current;if(el){el.style.height='auto';el.style.height=el.scrollHeight+'px'}},[text])
  async function send(){
    if(!text.trim()||busy||!allowed||changed)return
    const id=sent.current?.text===text&&sent.current.epoch===r.epoch?sent.current.id:crypto.randomUUID()
    sent.current={id,epoch:r.epoch,text}
    mention(false)
    if(await act({kind:'post',text,id})){set(old=>old===text?'':old);sent.current=null}
  }
  if(r.mode==='done')return <div className="closed"><button className="soft" onClick={()=>show('record')}><ScrollText size={17}/>會議紀錄</button>{meHost?<button className="outline" onClick={()=>m.open(r.board.sessions.length?'summary':'digest')}><ScrollText size={17}/>{r.board.sessions.length?'補充結論':'交接摘要'}</button>:<button className="outline" onClick={()=>m.go('inbox')}>查看通知</button>}</div>
  const placeholder=meHost?'隨時插話，或 @ 提及成員…':myTurn?'以 '+r.seats[me].name+' 的身分發言…':r.mode==='paused'?'主持人已暫停討論':'等待 '+current?.name+' 發言…'
  return <div className="composer">
    {!meHost&&<div className="myrole"><b>你是 {r.seats[me].name}</b> · {r.seats[me].role}。{myTurn?'請讀過最新對話，再送出一次回覆。':'請留在此頁，輪到你時再發言。'}</div>}
    {changed&&<button className="review" onClick={()=>setDraft(r.epoch)}>有新的會議進度，點此確認已讀後再發言</button>}
    {at&&<div className="mentionlist">
      <div className="between"><b>提及成員</b><button className="icon" aria-label="關閉" onClick={()=>mention(false)}><X size={18}/></button></div>
      {r.seats.map((s,i)=><button className="item" key={i} onClick={()=>{set((text.replace(/@$/,'')+'@'+s.name+' ').slice(0,MAX_CHARS));mention(false);setDraft(r.epoch);input.current?.focus()}}>
        <Pixel s={s} size={32}/>{s.name}<small>{s.role}</small></button>)}
    </div>}
    <div className="inputbar">
      {meHost&&<button className="icon manage mobile" aria-label="成員與邀請" title="管理席位" onClick={()=>show('seats')}><UsersRound size={21}/></button>}
      <button className="icon mobile" aria-label="比較觀點" title="比較觀點" onClick={()=>m.open('opinions')}><MessageSquareText size={20}/></button>
      <button className="icon wide" aria-label="提及成員" disabled={!allowed} onClick={()=>mention(!at)}><AtSign size={21}/></button>
      <textarea ref={input} rows={1} maxLength={MAX_CHARS} value={text} disabled={!allowed} aria-label="會議發言" placeholder={placeholder}
        onChange={e=>{if(!text)setDraft(r.epoch);set(e.target.value);mention(e.target.value.endsWith('@'))}}
        onKeyDown={e=>{
          if(e.key==='Escape')mention(false)
          if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&(!matchMedia('(pointer: coarse)').matches||e.ctrlKey||e.metaKey)){e.preventDefault();void send()}
        }}/>
      <button className="send" aria-label="送出發言" title="送出發言" disabled={!allowed||!text.trim()||busy||changed} onClick={send}><Send size={19} strokeWidth={2.3}/></button>
    </div>
    {text.length>MAX_CHARS-90&&<small>{text.length} / {MAX_CHARS}</small>}
    {!ticket&&!!text&&<small className="sampleNotice">示範會議只在本頁練習，不會發送給 AI。</small>}
  </div>
}
function Aside({m,select}:{m:Model;select:Select}){
  const {view:{room:r,me,presence,now},show,ticket}=m
  const admin=me===host, pins=r.entries.filter(e=>e.pinned)
  return <aside className="wide">
    <section className="rail">
      <div className="between"><h2>與會成員<span className="count">{r.seats.length+1}</span></h2><button className="icon" title="席位詳情" aria-label="席位詳情" onClick={()=>show('seats')}><Settings2 size={18}/></button></div>
      <div className="attendee"><span className="userIcon"><UserRound size={21}/></span><div className="grow"><b>{admin?'我':'主持人'}</b><small>{admin?'主持人':'會議管理'}</small></div><span className="hosttag">HOST</span></div>
      {r.seats.map((s,i)=><button key={i} className="attendee" onClick={()=>select(i)}><Pixel s={s}/><div className="grow"><b>{s.name}{me===i?'（你）':''}</b><small>{s.role}</small></div>
        {r.mode==='live'&&r.queue[0]===i?<Voice/>:ticket&&now-presence[i]<48000?<span className="online" title="最近連線"/>:<ChevronRight size={16} className="dim"/>}</button>)}
      {admin&&<button className="outline whole" onClick={()=>m.root?m.switchRoom(m.root):show(ticket?'invite':'new')}><UserRoundPlus size={18}/>{m.root?'助理中心':ticket?'邀請助理':'建立會議並邀請'}</button>}
    </section>
    <section className="rail tools">
      <h2>會議工具</h2>
      <MeetingActions m={m}/>
      <button className="item" onClick={()=>m.open('opinions')}><MessageSquareText size={19}/>比較觀點<ChevronRight size={16}/></button>
      {admin&&<button className="item" onClick={()=>show('relay')}><ClipboardPaste size={19}/>手動接力<ChevronRight size={16}/></button>}
      <button className="item" onClick={()=>show('record')}><ScrollText size={19}/>會議紀錄{pins.length>0&&<span className="count">{pins.length} ★</span>}<ChevronRight size={16}/></button>
      <button className="item" onClick={()=>show('help')}><CircleHelp size={19}/>使用說明<ChevronRight size={16}/></button>
    </section>
  </aside>
}

export default function Roundly(){
  const m=useRoom(),{view:{me},panel,show,ticket,ready,error,offline,notice}=m
  const [chosen,setChosen]=useState({ticket,index:0}),[entry,pick]=useState('')
  const index=chosen.ticket===ticket?chosen.index:0
  const select=(index:number)=>setChosen({ticket,index})
  const seat=(n:number)=>{select(n);show('seats')}
  const visitor=me!==host
  const [expanded,expand]=useState('')
  useGuestTools(m)
  const overlay=<><Sheets m={m} index={index} select={select} entry={entry}/>
    {notice&&<div key={notice} role="status" className="toast">{notice}</div>}</>
  if(m.isHub&&m.hub&&!error)return <div className="app"><TeamCenter key={ticket} m={m} h={m.hub}/>{overlay}</div>
  if(m.root&&visitor&&ready&&!error&&expanded!==ticket)return <div className="app"><AgentSpace key={ticket+m.view.room.board.sessions.length} m={m} full={()=>expand(ticket)}/>{overlay}</div>
  return <div className="app">
    <header className="top" inert={panel!=='none'||!!m.copyText}><div className="topin">
      <Brand/>
      {!ready||error?null:!visitor?<div className="row topactions">
        {!ticket&&<button className="teamAccess" onClick={()=>show('teams')}><UsersRound size={17}/>助理中心</button>}
        {m.root?<button className="teamAccess" onClick={()=>m.switchRoom(m.root)}><UsersRound size={17}/>助理中心</button>:<button className="historyBtn" title="我的會議" aria-label="我的會議" onClick={()=>show('history')}><History size={20}/><span>我的會議</span></button>}
        {ticket?<button className="primary" onClick={()=>m.open(m.view.room.mode==='done'?'call':'finish')}><UsersRound size={18}/>{m.view.room.mode==='done'?'召集開會':'散會'}</button>:<button className="primary" onClick={()=>show('new')}><Plus size={19} strokeWidth={2.4}/>新會議</button>}
      </div>:m.root?<button className="outline" onClick={()=>{expand('');m.switchRoom(m.root)}}>回收件匣</button>:<button className="outline" onClick={()=>show('record')}><ScrollText size={17}/>會議紀錄</button>}
    </div></header>
    {!ready?<div className="opening"><LoaderCircle size={26} className="spin"/>正在進入圓桌</div>:error?<div className="opening"><WifiOff size={35}/><h2>無法進入會議</h2><p>{error}</p><div className="row">{m.root&&!m.isHub&&<button className="soft" onClick={()=>m.switchRoom(m.root)}>回到團隊</button>}<button className="outline" onClick={()=>m.switchRoom('')}>回到示範</button><button className="primary" onClick={()=>show('paste')}>貼上新連結</button></div></div>:
      <main inert={panel!=='none'||!!m.copyText}>
        <section className={'room'+(m.page!=='discussion'?' secondary':'')}>
          <Scene m={m} select={seat}/>
          <Navigation m={m}/>
          <Alerts m={m} key={ticket}/>
          {m.page==='discussion'&&<Flow m={m}/>}
          <Workspace m={m}/>
          {offline&&<button className="review" onClick={()=>m.switchRoom(ticket)}><RefreshCw size={15}/>網路已中斷，點此重新連線</button>}
          <div className="chatArea" hidden={m.page!=='discussion'}>
          <Conversation key={'chat'+ticket+m.view.room.board.sessions.length} m={m} pick={e=>{pick(e.id);show('entry')}}/>
          <Composer m={m} key={'composer'+ticket+m.view.room.board.sessions.length}/>
          </div>
        </section>
        <Aside m={m} select={seat}/>
      </main>}
    {overlay}
  </div>
}
